export function assertNoEnvFiles(files){
  if(files.some(name=>/^\.env(?:\.|$)/.test(name)&&name!=='.env.example'))throw Error('Browser tests require a sanitized checkout without dotenv files. Use the offline container recipe; do not move or expose real credentials.');
}
export function assertFixtureBuild(stamp,buildId){
  if(stamp?.provider!=='http://127.0.0.1:54329'||stamp?.buildId!==buildId)throw Error('Run npm run build:e2e before browser tests; a normal deployment build is not an isolated test target.');
}
