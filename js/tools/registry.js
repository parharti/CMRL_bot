/* Tools. Each file in js/tools/ registers one or more.
   run(args, ctx) draws its card and returns {memo}, a short note for Qwen's memory.
   It returns {needsReply:true, result, sources?} when Qwen must put the answer into words (second call).
   internal:true = used by chips and rules only, not offered to Qwen. */
const TOOL={};
function defineTool(t){TOOL[t.name]=t}
const STR=d=>({type:"string",description:d}),ENUM=v=>({type:"string",enum:v});
const toolSchemas=()=>Object.values(TOOL).filter(t=>!t.internal).map(t=>({type:"function",function:{name:t.name,description:t.description,parameters:{type:"object",properties:t.props||{},required:t.required||[]}}}));
/* what the conversation is about, shared by tools */
const st={lastRoute:null,lastStation:null,pending:null,lastRef:null};
/* A place that is not a station. Written by code, never by Qwen, so no station can be made up. */
const unknownStation=n=>{const a=areaKey(n);return a?areaCard(a):unknownPlace(n)};
async function runTool(name,args,ctx={}){const t=TOOL[name];if(!t)return{needsReply:true,result:{error:"unknown tool"}};return await t.run(args||{},ctx)||{}}
