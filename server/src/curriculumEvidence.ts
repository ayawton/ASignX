import { randomBytes } from 'node:crypto';

export interface EvidenceScope { userId:string; runId:string; questionId:string; version:number }
/** Only private recognition transport results enter this registry. No frames stored.
 * Unsubmitted captures expire; committed answers live in the database run history.
 */
export class CurriculumEvidence {
    private entries=new Map<string,EvidenceScope & {label:string;confidence:number;expires:number}>();
    constructor(private now:()=>number=Date.now) {}
    capture(scope:EvidenceScope,label:string,confidence:number) {
        for(const [id,item] of this.entries) if(item.expires<=this.now()) this.entries.delete(id);
        if(this.entries.size>=256) throw new Error('evidence_capacity');
        if(!label || !Number.isFinite(confidence) || confidence<0.8 || confidence>1) throw new Error('invalid_evidence');
        const id=randomBytes(32).toString('base64url');
        this.entries.set(id,{...scope,label,confidence,expires:this.now()+60000});
        return id;
    }
    grade(id:string,scope:EvidenceScope,target:string) {
        const item=this.entries.get(id);
        if(!item || item.expires<=this.now() || item.userId!==scope.userId || item.runId!==scope.runId
            || item.questionId!==scope.questionId || item.version!==scope.version) throw new Error('invalid_evidence');
        return item.label===target;
    }
    clearUser(userId:string) {for(const [id,item] of this.entries) if(item.userId===userId) this.entries.delete(id);}
}

/** Assemble observed letters without filtering wrong letters toward the answer.
 * A release between identical letters is required, as in the existing recognizer.
 */
export function appendObservedLetter(state:{word:string;released:boolean},label:string|null,noHands:boolean) {
    if(noHands) return {...state,released:true};
    if(!label || !/^[A-IK-Y]$/.test(label) || state.word.length>=20) return state;
    if(!state.released && state.word.at(-1)===label) return state;
    return {word:state.word+label,released:false};
}
