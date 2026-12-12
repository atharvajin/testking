import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function load(path,modules={},globals={}) {
  const {outputText}=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
  const exports={};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},URL,AbortSignal,console,process:{env:{}},...globals});return exports;
}
const navigation=load('../lib/login-destination.ts');
const jsx=(type,props,key)=>({type,props,key});
const nodes=tree=>!tree?[]:Array.isArray(tree)?tree.flatMap(nodes):typeof tree==='object'?[tree,...nodes(tree.props?.children)]:[];
const exportsOf=names=>Object.fromEntries(names.map(name=>[name,name]));
function hooks(){const slots=[];let cursor=0;return {slots,reset:()=>{cursor=0;},react:{Suspense:'Suspense',useEffect:()=>{},useRef:initial=>{const index=cursor++;return slots[index]??=( {current:initial} );},useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];}}};}

test('login destination labels match route boundaries and keep return URLs safe',()=>{
  assert.equal(navigation.loginDestinationLabel('/planner'),'your planner');
  assert.equal(navigation.loginDestinationLabel('/notebook?exam=xat'),'your mistake notebook');
  assert.equal(navigation.loginDestinationLabel('/dashboard-other'),null);
  assert.equal(navigation.loginDestinationLabel('https://foreign.invalid/dashboard'),null);
  assert.equal(navigation.loginNavigationHref('/login','/dashboard',true),'/login?next=%2Fdashboard');
  assert.equal(navigation.loginNavigationHref('/login','/calendar',true),'/calendar');
  assert.equal(navigation.loginNavigationHref('/','/planner',true),'/planner');
  assert.equal(navigation.loginNavigationHref('/login','/planner',false),'/planner');
});

test('private tab taps on login close the mobile menu even with the same pathname and target',()=>{
  const h=hooks();let scrolled=0;
  const {default:Header}=load('../components/SiteHeader.tsx',{'@/components/SearchTrigger':{default:'SearchTrigger'},'lucide-react':{Search:'Search'},'react':h.react,'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'Link'},'next/navigation':{usePathname:()=>'/login'},'@/components/BrandLogo':{default:'BrandLogo'},'@/lib/login-destination':navigation},{document:{getElementById:id=>id==='auth-title'?{scrollIntoView:()=>{scrolled++;}}:null}});
  const render=props=>{h.reset();return Header(props);};
  for(const props of [{name:null},{name:'Guest',guest:true}]){
    for(const label of ['Planner','Dashboard','Notebook','Dashboard']){
      let tree=render(props);nodes(tree).find(node=>node.props?.['aria-label']==='Open menu').props.onClick();
      tree=render(props);assert.ok(nodes(tree).some(node=>node.type==='nav'&&node.props.className.includes('nav--open')));
      const link=nodes(tree).find(node=>node.type==='Link'&&node.props.children===label);
      assert.equal(link.props.href,'/login?next='+encodeURIComponent('/'+label.toLowerCase()));
      link.props.onClick();tree=render(props);assert.ok(!nodes(tree).some(node=>node.type==='nav'&&node.props.className.includes('nav--open')));
    }
  }
  assert.equal(scrolled,8);
  const signedIn=render({name:'Student'});assert.equal(nodes(signedIn).find(node=>node.type==='Link'&&node.props.children==='Dashboard').props.href,'/dashboard');
});

test('changing the requested private page updates login feedback and submission without resetting verification',async()=>{
  const h=hooks();let requested='/planner',posted,replaced;
  const modules={'react':h.react,'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'Link'},'next/navigation':{useSearchParams:()=>({get:key=>key==='next'?requested:null})},'@/components/AuthFrame':{default:'AuthFrame'},'@/components/Captcha':{default:'Captcha'},'@/components/PasswordField':{default:'PasswordField'},'@/components/ui/button':{Button:'Button'},'@/components/ui/input':{Input:'Input'},'@/components/ui/field':exportsOf(['Field','FieldGroup','FieldLabel','FieldSeparator']),'@/components/ui/alert':exportsOf(['Alert','AlertDescription']),'@/components/ui/spinner':{Spinner:'Spinner'},'@/lib/auth-actions':{},'@/lib/exam':load('../lib/exam.ts'),'@/lib/login-destination':navigation};
  const api=load('../app/login/page.tsx',modules,{FormData:class{get(key){return key==='email'?'student@example.invalid':'test-password';}},fetch:async(_url,options)=>{posted=JSON.parse(options.body);return{json:async()=>({ok:true,next:posted.next})};},window:{location:{replace:path=>{replaced=path;}}}});
  const Page=api.default();const Form=Page.props.children.props.children.type;
  const render=()=>{h.reset();return Form();};
  let tree=render();assert.ok(nodes(tree).some(node=>node.type==='AlertDescription'&&node.props.children.join('').includes('your planner')));
  nodes(tree).find(node=>node.type==='Captcha').props.onToken('verified-token');
  for(const [path,label] of [['/dashboard','your dashboard'],['/notebook','your mistake notebook']]){requested=path;tree=render();assert.ok(nodes(tree).some(node=>node.type==='AlertDescription'&&Array.isArray(node.props.children)&&node.props.children.join('').includes(label)));assert.equal(nodes(tree).find(node=>node.type==='Captcha').key,0);}
  await tree.props.onSubmit({preventDefault(){},currentTarget:{}});
  assert.equal(posted.next,'/notebook');assert.equal(posted.captcha,'verified-token');assert.equal(replaced,'/notebook');
});
