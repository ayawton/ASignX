import assert from 'node:assert/strict'
import { createServer } from 'vite'

const original = { window: globalThis.window, FormData: globalThis.FormData }
const state = { values: [], index: 0, failed: false, navigations: [], errors: [] }
globalThis.__authFeedback = state
globalThis.window = { location: { origin: 'https://asignx.example' } }
globalThis.FormData = class { *[Symbol.iterator]() { yield ['email', 'learner@example.com']; yield ['password', 'new-password'] } }
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests/auth-feedback', envPrefix: 'AUTH_FEEDBACK_TEST_', server: { middlewareMode: true }, appType: 'custom', ssr: { noExternal: ['react', 'react-router-dom'], external: ['react/jsx-runtime', 'react/jsx-dev-runtime'] }, plugins: [{
    name: 'auth-feedback-mocks', enforce: 'pre',
    resolveId(source, importer) {
        if(source==='../components/AuthLayout')return '\0feedback-layout'
        if (!/\/(Login|Auth|ForgotPassword|ConfirmationResend)\.jsx$/.test(importer?.replaceAll('\\', '/') || '')) return
        if (source === 'react') return '\0feedback-hooks'
        if (source === 'react-router-dom') return '\0feedback-router'
        if (['../auth', '../login', '../registration', '../confirmation'].includes(source)) return '\0feedback-account'
        if (source === '../data/errorDialog') return '\0feedback-errors'
        if (source === './AuthCallback') return '\0feedback-callback'
    },
    load(id) {
        if(id==='\0feedback-layout')return 'export default function Layout({children}){return children}'
        if (id === '\0feedback-hooks') return `const s=globalThis.__authFeedback; export function useState(v){const i=s.index++;if(!(i in s.values))s.values[i]=v;return[s.values[i],v=>s.values[i]=typeof v==='function'?v(s.values[i]):v]}export const useEffect=()=>{};export const useRef=v=>({current:v});`
        if (id === '\0feedback-router') return `export const Link='a';export const useSearchParams=()=>[new URLSearchParams()];export const useNavigate=()=> (to)=>globalThis.__authFeedback.navigations.push(to);`
        if (id === '\0feedback-account') return `const run=async()=>{if(globalThis.__authFeedback.failed)throw new Error('Request failed');return {session:null}};export const supabase={auth:{updateUser:run,resetPasswordForEmail:run}};export const internalPath=()=>'/dashboard';export const useAuth=()=>({user:{id:'learner'},loading:false});export const loginAccount=run;export const registerAccount=run;export const resendConfirmation=run;`
        if (id === '\0feedback-errors') return `export const showErrorDialog=e=>globalThis.__authFeedback.errors.push(e);`
        if (id === '\0feedback-callback') return 'export default ()=>null'
    },
}] })
function nodes(tree) {
    if (Array.isArray(tree)) return tree.flatMap(nodes)
    if (!tree || typeof tree !== 'object') return []
    return [tree, ...nodes(tree.props?.children)]
}
try {
    const store = await vite.ssrLoadModule('/src/data/successToast.js')
    const { default: Login } = await vite.ssrLoadModule('/src/pages/Login.jsx')
    const { Register, ResetPassword } = await vite.ssrLoadModule('/src/pages/Auth.jsx')
    const { default: ForgotPassword } = await vite.ssrLoadModule('/src/pages/ForgotPassword.jsx')
    const { default: Resend } = await vite.ssrLoadModule('/src/components/ConfirmationResend.jsx')
    const cases = [
        [Login, {}, null],
        [Register, {}, 'Registration submitted.'],
        [ResetPassword, {}, 'Password updated successfully.'],
        [ForgotPassword, {}, 'Password reset requested.'],
        [Resend, { next: '/dashboard' }, 'Confirmation email requested.'],
    ]
    for (const [Component, props, expected] of cases) {
        for (const failed of [false, true]) {
            state.values = []; state.index = 0; state.failed = failed; state.errors = []; state.navigations = []
            for (const item of store.getSuccessToasts()) store.dismissSuccessToast(item.id)
            const render = () => {
                state.index = 0
                let tree = Component(props)
                if (typeof tree.type === 'function') tree = tree.type(tree.props)
                return tree
            }
            const form = nodes(render()).find(node => node.type === 'form')
            await form.props.onSubmit({ preventDefault() {}, currentTarget: { reset() {} } })
            assert.deepEqual(store.getSuccessToasts().map(item => item.message), failed || expected === null ? [] : [expected], `${Component.name}: only eligible successful actions show a toast`)
            assert.equal(state.errors.length, failed ? 1 : 0)
            if (!failed && Component === Login) assert.deepEqual(state.navigations, ['/dashboard'], 'Login redirects without a success toast')
            if (!failed && Component === ResetPassword) assert.deepEqual(state.navigations, ['/dashboard/profile'])
            if (!failed && Component === Register) assert.ok(nodes(render()).some(node => node.type === 'h2' && node.props.children === 'Check your email.'), 'Registration instructions persist')
            if (!failed && Component === ForgotPassword) assert.ok(nodes(render()).some(node => node.props?.className === 'studio-recovery-sent'), 'Reset instructions persist')
        }
    }
    console.log('PASS account success toasts, failure suppression, persistent instructions and reset destination')
} finally {
    await vite.close(); Object.assign(globalThis, original); delete globalThis.__authFeedback
}
