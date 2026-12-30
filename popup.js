"use strict";
const el=id=>document.getElementById(id);
const practice=location.protocol==="file:" || location.search==="?practice";
const example="测试人 00000019900101000X 13800000000\n示例路支行 10";
let profile=null, tab=null, fields=null, choices={}, busy=false, editing=true, approved=false, ready=false;
const paste=el("paste"), keep=el("keep"), fill=el("fill"), notice=el("notice");
function tell(msg="",warn=false){
  notice.textContent=msg; notice.hidden=!msg; notice.className=warn?"warn":"";
}
function display(k,v){
  if(!v)return "—";
  if(k==="id")return v.slice(0,3)+" •••• •••• ••• "+v.slice(-4);
  if(k==="phone")return v.slice(0,3)+" •••• "+v.slice(-4);
  return v;
}
function render(report={}){
  const ok=!!profile && !editing;
  el("editor").hidden=!editing;
  el("example").hidden=!!profile || !!paste.value;
  el("recognize").hidden=!paste.value;
  el("recognize").disabled=busy || !ready;
  el("heading").textContent=editing?"粘贴预约信息":fields?"指定栏位":practice?"演练资料":"已识别的预约信息";
  el("bind").hidden=!ok || !tab;
  el("bind").textContent=fields?"返回预览":"指定栏位";
  el("edit").hidden=!profile||!!fields;
  el("edit").textContent=editing?"取消":"修改";
  el("erase").disabled=busy||!(profile||paste.value);
  el("edit").disabled=el("bind").disabled=keep.disabled=paste.disabled=el("example").disabled=busy||!ready;
  el("retention").hidden=practice || !!fields;
  el("dest").hidden=practice||!tab;
  el("card").replaceChildren();
  for(const [key,label] of Object.entries(labels)){
    const row=document.createElement("div");row.className="row";
    const title=document.createElement("span");title.textContent=label;row.append(title);
    if(fields && profile[key]){
      const select=document.createElement("select");
      select.setAttribute("aria-label",label+"对应栏位");
      select.add(new Option("自动识别",""));select.add(new Option("跳过此项","skip"));
      for(const item of fields){
        if((item.sel&&!["branch","count"].includes(key)) || (item.numeric&&key!=="count"))continue;
        select.add(new Option(item.label,item.key));
      }
      select.value=choices[key]||"";
      select.onchange=()=>{choices[key]=select.value; approved=false;render()};
      row.append(select);
    }else{
      const val=document.createElement("strong");val.textContent=display(key,ok?profile[key]:null);
      row.append(val);
      if(report[key]){
        const status=document.createElement("em");status.textContent=report[key];
        status.className=["已填","已有值"].includes(report[key])?"ok":"";
        row.append(status);
      }
    }
    el("card").append(row);
  }
  fill.disabled=!ready || busy || !ok || !tab;
  fill.textContent=busy?"处理中…":practice?"填入模拟表单  →":approved?"确认填入此网站  →":"填入当前页面  →";
  el("hint").textContent=(!tab&&!practice)?"请在银行的 HTTPS 预约页打开插件。":"只填空白项，验证码和提交由你完成。";
}
async function storeProfile(data){
  if(practice)return;
  const {local,session}=chrome.storage;
  await Promise.all([local.remove("reservation"),session.remove("reservation")]);
  if(data)await (keep.checked?local:session).set({reservation:data});
}
async function save(data){
  busy=true;render();
  try{
    await storeProfile(data);
    profile=data;editing=!data;paste.value="";fields=null;choices={};approved=false;
    if(!data)keep.checked=false;
    tell(!data?"已清除插件资料，网页已填内容不变。":practice?"已识别，请核对模拟表单。":keep.checked?"✓ 已保存在本机，点击修改可查看原文。":"✓ 本次会话可恢复，关闭弹窗后仍可用。");
  }catch{tell("存储操作失败，请检查扩展权限并重试。",true)}
  finally{busy=false;render()}
}
function parseInput(){
  if(busy)return;
  const {error,data}=parseBooking(paste.value);
  if(error){tell(paste.value.trim()?error:"",true);render();return}
  save(data);
}
paste.addEventListener("input",event=>{
  el("erase").disabled=!(profile||paste.value);
  el("example").hidden=!!profile || !!paste.value;
  el("recognize").hidden=!paste.value;
  if(event.inputType==="insertFromPaste" || event.inputType==="insertFromDrop")parseInput();
  else tell("编辑完成后按 Ctrl + Enter 识别。");
});
paste.addEventListener("keydown",ev=>{
  if(ev.key==="Enter"&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();parseInput()}
});
el("recognize").onclick=parseInput;
el("example").onclick=()=>{paste.value=example;parseInput()};
el("edit").onclick=()=>{
  editing=!editing;approved=false;choices={};fields=null;
  paste.value=editing?Object.keys(labels).filter(k=>profile[k]).map(k=>labels[k]+"："+profile[k]).join(" "):"";
  tell(editing?"整段粘贴可替换，手动修改后按 Ctrl + Enter 保存。":"已取消修改。");
  render();if(editing){paste.focus();paste.select()}
};
keep.onchange=async()=>{
  if(profile){
    busy=true;render();
    try{await storeProfile(profile);tell(keep.checked?"已保存到本机。":"已改为仅本次会话保留。")}
    catch{tell("存储操作失败，请重新打开插件检查。",true)}
    finally{busy=false;render()}
  }
};
el("erase").onclick=()=>save(null);
el("demo").onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL("popup.html?practice")});
el("reset").onclick=()=>{for(const input of el("sample").querySelectorAll("input,select"))input.value="";choices={};fields=null;tell();render()};
async function run(scan){
  if(busy||!tab||!profile||editing)return;
  const keys=Object.values(choices).filter(v=>v&&v!=="skip");
  if(!scan && keys.length!==new Set(keys).size){tell("两项不能指定到同一栏。",true);return}
  if(!scan&&!practice&&!approved){
    approved=true;tell("请核对下方域名，确认是银行官方预约页后再点一次。填入后网页可读取资料。",true);render();return;
  }
  approved=false;busy=true;render();
  let report={};
  try{
    const data=scan?null:Object.fromEntries(Object.entries(profile).filter(([key])=>choices[key]!=="skip"));
    let response;
    if(practice)response=fillBooking(data,null,choices,el("sample"));
    else{
      const [active]=await chrome.tabs.query({active:true,currentWindow:true});
      if(active?.id!==tab.id||active.url!==tab.url||active.pendingUrl)throw Error();
      const [out]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:fillBooking,args:[data,tab.url,choices]});
      response=out.result;
    }
    if(response.error){tell(response.error,true);return}
    if(scan){
      if(!response.fields.length){tell("没有找到可指定的空白栏，请手动填写。",true);return}
      fields=response.fields;
      tell("按页面顺序指定空白栏。保留“自动识别”的项仍会自动匹配。");
    }else{
      fields=null;report=response.result;
      for(const key of Object.keys(choices))if(choices[key]==="skip")report[key]="已跳过";
      const n=Object.values(report).filter(x=>x==="已填").length;
      const partial=Object.values(report).some(x=>!["已填","已有值","已跳过"].includes(x));
      tell("本次填入 "+n+" 项。"+(partial?"请检查未填项，可用「指定栏位」或手填。":"请到网页核对，尚未提交。"),partial);
      choices={};
    }
  }catch{tell("页面已变化或不允许访问。请在银行预约页重新打开插件。",true)}
  finally{busy=false;render(report)}
}
el("bind").onclick=()=>{if(fields){fields=null;choices={};approved=false;tell();render()}else return run(true)};
fill.onclick=()=>run(false);
document.addEventListener("keydown",ev=>{
  if(ev.key==="Enter" && !ev.repeat && !ev.isComposing && !ev.ctrlKey && !ev.metaKey && ev.target===document.body && !fill.disabled){
    ev.preventDefault();run(false);
  }
});
async function init(){
  render();
  if(practice){
    tab={};el("practice").hidden=false;el("demo").hidden=true;
    document.body.className="practice";
  }else{
    try{
      const [active]=await chrome.tabs.query({active:true,currentWindow:true});
      if(active?.url?.startsWith("https://")&&!active.pendingUrl){
        tab=active;el("host").textContent=new URL(tab.url).host;
      }
      await chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"});
      const saved=(await chrome.storage.local.get("reservation")).reservation;
      keep.checked=!!saved;
      profile=saved || (await chrome.storage.session.get("reservation")).reservation || null;
      editing=!profile;
      if(profile)tell(saved?"✓ 已从本机恢复，按 Enter 核对目标网站。":"✓ 已恢复本次会话资料，按 Enter 核对目标网站。");
    }catch{tell("无法读取保存的资料，请检查浏览器扩展设置。",true)}
  }
  ready=true;render();if(editing)paste.focus();
}
init();
