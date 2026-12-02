export const SIGN_VIDEO_BUCKET='sign-videos'
export const LEGACY_SIGN_VIDEO_BUCKET='learning-media'
export async function signedSignVideo(storage,path,legacy=false){
 let result=await storage.from(legacy?LEGACY_SIGN_VIDEO_BUCKET:SIGN_VIDEO_BUCKET).createSignedUrl(path,3600)
 if(result.error&&!legacy)result=await storage.from(LEGACY_SIGN_VIDEO_BUCKET).createSignedUrl(path,3600)
 if(result.error||!result.data?.signedUrl)throw result.error||Error('Video unavailable.')
 return result.data.signedUrl
}
