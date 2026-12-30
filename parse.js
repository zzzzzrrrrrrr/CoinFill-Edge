"use strict";
const labels = {name:"姓名", id:"身份证号", phone:"手机号", branch:"网点", count:"数量"};
function parseBooking(raw) {
  const fail = error => ({error});
  let s = raw.normalize("NFKC").trim().replace(/[\u200b-\u200d\ufeff]/g,"");
  if(!s) return fail("请粘贴一位预约人的资料。");
  if(s.length>500 || /验证码|密码|银行卡|安全码|动态码|口令|短信|https?:/i.test(s)) return fail("请只保留姓名、证件号、手机、网点和数量。");
  const ids = s.match(/(?<!\d)\d{6}[ -]?(?:18|19|20)\d{2}[ -]?\d\d[ -]?\d\d[ -]?\d{3}[\dxX](?!\d)/g)||[];
  if(ids.length!==1) return fail(ids.length ? "检测到多人资料，请每次只粘贴一人。" : "请检查 18 位身份证号，可用 X 结尾。");
  const id=ids[0].replace(/[ -]/g,"").toUpperCase();
  const dt=new Date(Date.UTC(+id.slice(6,10),+id.slice(10,12)-1,+id.slice(12,14)));
  if(dt.toISOString().slice(0,10).replace(/-/g,"")!==id.slice(6,14))return fail("请检查身份证号中的出生日期。");
  s=s.replace(ids[0]," ");
  const phones=s.match(/(?<!\d)(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?!\d)/g)||[];
  if(phones.length!==1)return fail(phones.length?"请只保留一个手机号。":"请检查 11 位手机号。");
  const phone=phones[0].replace(/\D/g,"").slice(-11);
  s=s.replace(phones[0]," ").replace(/(?:本人|预约人|客户)?(?:居民)?身份证(?:件)?(?:号码|号)?|(?:本人|预约人|客户)?证件(?:号码|号)|(?:本人|客户|预约人|联系|预留)?手机(?:号码|号)?|联系电话|联系方式|电话号码|电话/g," ")
     .replace(/(?:预约兑换|预约|兑换|领取)?(?:数量|枚数|张数|套数|个数)/g," ")
     .replace(/[,:，、;；。|\/]+/g," ").trim();
  const nums=[...s.matchAll(/(?:^|\s)(\d{1,3})\s*(?:枚|张|套|个|份)?(?=\s|$)/g)];
  if(nums.length>1 || nums[0]?.[1]==="0" || (nums.length && !Number(nums[0][1])))return fail("请只保留一个大于零的预约数量。");
  const count=nums.length?String(Number(nums[0][1])):"";
  if(nums.length)s=s.replace(nums[0][0]," ");
  s=s.replace(/(?:预约人|客户|本人|真实)?姓名|预约人|名字/g," @N ").replace(/(?:预约兑换|选择|预约|兑换|领取|办理)?(?:银行网点|网点名称|网点|支行名称)/g," @B ").trim().replace(/\s+/g," ");
  if((s.match(/@N/g)||[]).length>1 || (s.match(/@B/g)||[]).length>1)return fail("请只粘贴一份资料。");
  let name="",branch="";
  const pieces=s.replace(/^@N /,"").split(" @B ");
  if(s.startsWith("@B ") && s.includes(" @N ")) [branch,name]=s.slice(3).split(" @N ");
  else if(pieces.length===2) [name,branch]=pieces;
  else {
    const words=pieces[0].split(" ");
    name=words.shift(); branch=words.join("");
  }
  name=name.trim(); branch=branch.trim();
  if(!/^[\p{Script=Han}·•]{2,30}$/u.test(name)||/银行|支行|网点|营业部/.test(name))return fail("姓名请放在最前面，或使用“姓名、网点”标签分开。");
  if(branch.length>65 || /[@<>]|\d{6,}/.test(branch) || (branch && !/银行|支行|分行|分理处|营业|储蓄|网点|分社|信用社|办事处/.test(branch) && !s.includes("@B")))return fail("请检查网点名称，或在名称前加“网点”二字。");
  return {data:{name,id,phone,branch,count}};
}
