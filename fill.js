"use strict";
// This function is injected in an isolated world. Keep all its dependencies inside.
function fillBooking(data, expected, choices = {}, root) {
  const doc=root || document;
  if(!root && (location.protocol!=="https:" || location.href!==expected || window.top!==window))return {error:"网址已改变，请重新打开插件。"};
  const result={}, candidates={}, seen=[];
  const rules={
    name:/^(?:(?:客户|预约人|预约|申请人|持有人|本人|真实|用户|兑换人|领用人|领取人|个人)?(?:姓名|名字)|预约人|(?:real|user|cust|customer|client|reserve|order|apply|person|book|full|true|applicant)name|name|xm)$/i,
    id:/^(?:(?:本人|个人|预约人|客户)?(?:居民)?(?:身份证件?|有效证件|证件)(?:号(?:码)?|编号)?|(?:idcard|identitycard|identity|cert|certificate|paper|document|cardid|credential|zj|sfz|id)(?:num|number|no|code|hm|h)|idcard|sfz|zjhm)$/i,
    phone:/^(?:(?:本人|客户|预约人|联系|预留|常用|移动|银行预留)?(?:手机|电话|联系电话|移动电话)(?:号|号码)?|联系方式|(?:cellphone|mobilephone|telephone|phone|tel|mobile|mobil|contactphone|sj)(?:num|number|no|hm|h)?|sjhm)$/i,
    branch:/^(?:(?:预约兑换|预约|兑换|领取|办理|指定|取币|取钞)?(?:银行)?(?:网点|支行|营业网点|机构)(?:名称)?|(?:bank)?(?:branch|outlet|org|dept)(?:name)?|wdmc)$/i,
    count:/^(?:(?:纪念币|纪念钞|币钞)?(?:预约兑换|预约|兑换|申请|领取|购买|申领)?(?:数量|张数|枚数|套数|份数|个数)|qty|quantity|count|(?:order|coin|book|reserve|apply|exchange|appoint)(?:num|number|count|qty|quantity)|yysl)$/i
  };
  const veto=/验证码|校验|动态|短信|口令|密码|安全码|卡号|银行卡|账号|帐号|金额|登录|登陆|代办|代理|经办|收款|转账|支付|联系人|查询|搜索|拼音|证件类型|证件种类|证件类别|captcha|verify|verification|sms|otp|passw|passcode|cvv|cvc|pin(?:code)?\b|account|credit|debit|secur|one.time|login|search|email|bankcard|amount|agent|proxy|cardtype|idtype|confirm|复核|再次|确认|图形码|授权码|手机码|vcode|validcode|checkcode|authcode|token|(?:^|\s)code(?:$|\s)|银行卡号|交易|借记|信用卡|开户|证件有效|邮箱/i;
  const clean=t=>String(t||"").normalize("NFKC").trim().replace(/\([^)]{0,36}\)/g,"").replace(/[\s*＊:：_\-]/g,"").replace(/^请(?:您)?(?:正确)?(?:填写|填入|输入|选择)(?:您的|本人)?/,"").replace(/(?:\d+位|必填|张|枚|套)$/,"");
  const visible=e=> {
    if(!e.isConnected || e.matches(":disabled,[readonly],[aria-disabled=true],[aria-readonly=true]") || e.closest("[hidden],[inert],[aria-hidden=true]"))return false;
    if(e.checkVisibility && !e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,opacityProperty:true,visibilityProperty:true}))return false;
    const r=e.getBoundingClientRect();
    return r.width>12 && r.height>8 && r.right>0 && r.bottom>0;
  };
  const compact=s=>(s||"").trim().replace(/\s/g,"");
  const blank=e=>e.tagName==="SELECT"?
    (e.selectedIndex<0 || (!e.value && !compact(e.selectedOptions[0]?.text)) || /^(?:[-—]+|[-—]*请(?:先)?选择.*|选择网点|选择数量)$/.test(compact(e.selectedOptions[0]?.text))):e.value==="";
  function classify(e){
    const sel=e.tagName==="SELECT";
    if(!(sel || ["text","tel","number"].includes(e.type)) || !visible(e))return;
    const labels=Array.from(e.labels||[]).map(l=>l.querySelector("select")?l.firstChild?.textContent:l.innerText);
    const ids=(e.getAttribute("aria-labelledby")||"").split(/\s+/).filter(Boolean);
    const words=[...labels,...ids.map(id=>document.getElementById(id)?.innerText), e.getAttribute("aria-label"),e.placeholder,e.title];
    for(let p=e,i=0;i<3 && p && p!==doc.body;i++,p=p.parentElement){
      const prev=p.previousElementSibling;
      if(prev && !prev.matches("input,select,button,textarea") && !prev.querySelector("input,select,textarea") && prev.innerText?.length<45){
        words.push(prev.innerText);break;
      }
      const parent=p.parentElement;
      if(parent && parent.querySelectorAll("input,select,textarea").length===1 && parent.innerText?.length<42 && !sel)words.push(parent.innerText);
    }
    const meta=[e.name,e.id];
    if(veto.test([...words,...meta,e.autocomplete].join(" ")))return;
    const matches=new Set();
    for(const w of [...words,...meta]){
      const token=clean(w);
      for(const [key,re] of Object.entries(rules)) if(re.test(token))matches.add(key);
    }
    if(!sel && e.getAttribute("role")==="combobox")return;
    const description=[...words,...meta].map(t=>String(t||"").trim()).find(t=>t&&t.length<50) || (sel?"下拉选项":"文本框");
    const auto=matches.size===1?[...matches][0]:"";
    const index=controls.indexOf(e);
    const key=JSON.stringify([index,e.type,e.id,e.name,description,auto]);
    const option={key, label:(index+1)+" · "+description.replace(/\d{5,}/g,"…").slice(0,25), auto, sel, numeric:e.type==="number"};
    if(!data) { if(blank(e)) fields.push(option);return; }
    const forced=Object.keys(choices).find(k=>choices[k]===key);
    if(!forced && (!auto || choices[auto]))return;
    const k=forced||auto;
    if(!data[k] || ((sel||e.getAttribute("role")==="combobox") && !["branch","count"].includes(k)))return;
    if(e.type==="number" && k!=="count")return;
    if(e.type==="tel" && k==="name")return;
    return k;
  }
  const controls=Array.from(doc.querySelectorAll("input,select")).filter(e=>visible(e)&& (e.tagName==="SELECT"||["text","tel","number"].includes(e.type)));
  const fields=[];
  for(const e of controls){
    const k=classify(e);
    if(k) (candidates[k]??=[]).push(e);
  }
  if(!data)return {fields};
  for(const [k,v] of Object.entries(choices))if(v && v!=="skip" && !candidates[k])return {error:"页面栏位已变，请重新指定。"};
  const forms=new Set(Object.values(candidates).flat().map(e=>e.form||doc.body));
  if(forms.size>1)return {error:"检测到多个表单，为避免混填已暂停。请手动填写。"};
  for(const k of ["branch","name","id","phone","count"]){
    if(!data[k])continue;
    if(choices[k]==="skip"){result[k]="已跳过";continue}
    const list=candidates[k]||[];
    if(list.length!==1){result[k]=list.length?"多处匹配":"未匹配";continue}
    const e=list[0], sel=e.tagName==="SELECT";
    if(!visible(e)||classify(e)!==k){result[k]="页面已变";continue}
    if(!blank(e)){result[k]="已有值";continue}
    let value=data[k];
    if(sel){
      const opts=Array.from(e.options).filter(o=>!o.matches(":disabled") && !o.hidden && o.value && (k==="branch"?compact(o.text)===compact(value):compact(o.text).replace(/[枚张套个份]$/,"")===value));
      if(opts.length!==1 || Array.from(e.options).filter(o=>o.value===opts[0].value).length!==1){result[k]="请手选";continue}
      value=opts[0].value;
    } else {
      if((e.maxLength>=0 && value.length>e.maxLength) || (k==="count"&& ((e.max && +value>+e.max)||(e.min && +value<+e.min)))){result[k]="超出限制";continue}
    }
    try{
      const proto=sel?HTMLSelectElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,"value").set.call(e,value);
      e.dispatchEvent(new Event("input",{bubbles:true,composed:true}));
      e.dispatchEvent(new Event("change",{bubbles:true}));
      result[k]=e.isConnected && e.value===value && e.validity?.valid!==false?"已填":"请核对";
      seen.push([k,e,value]);
    }catch{result[k]="请手填"}
  }
  for(const [key,el,val] of seen)if(!el.isConnected || el.value!==val)result[key]="请核对";
  return {result};
}
