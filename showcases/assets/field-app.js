(() => {
  "use strict";
  const node=document.getElementById("field-app-config");
  const root=document.querySelector("[data-app-work]");
  if (!node || !root) return;
  const config=JSON.parse(node.textContent);
  const lib=["print","box","runs"].includes(config.mode)?window.YHQuoteTools:window.YHBaseTools;
  if(!lib) return;
  const select=selector=>document.querySelector(selector);
  const h=select("[data-app-headline]"),list=select("[data-app-lines]"),status=select("[data-app-status]");
  const save=select("[data-app-save]"),restore=select("[data-app-restore]"),clear=select("[data-app-clear]"),
        download=select("[data-app-txt]"),bridge=select("[data-app-bridge]"),jump=select("[data-app-show]");
  const confirmBox=select("[data-delete-dialog]");
  const key="yh-field-draft:v1:"+config.slug,transfer="yh-field-brief:"+config.slug;
  let api;
  function draw(){
    if(!api)return;
    const r=api.result();
    h.textContent=r.headline;
    list.replaceChildren(...r.lines.map(line=>{const el=document.createElement("li");el.textContent=line;return el;}));
    for(const b of [download,bridge])b.disabled=!r.valid;
    status.textContent="";
  }
  api=lib.mount(config,root,draw);
  function readStored(){
    try {
      const raw=localStorage.getItem(key);
      if(!raw)return null;
      const entry=JSON.parse(raw);
      return entry&&entry.version===1&&entry.slug===config.slug&&typeof entry.state==="object"&&entry.state?entry:null;
    } catch{return null;}
  }
  function restoreDraft(announce=true) {
    const draft=readStored();
    if(!draft){if(announce)status.textContent="이 기기에 불러올 초안이 없습니다.";return;}
    api.setState(draft.state);draw();
    if(announce)status.textContent="이 기기에 보관한 초안을 불러왔습니다.";
  }
  function memo() {
    const r=api.result();
    return ["가상 예시 · "+config.brand+" / "+config.app,"예약한장 홈페이지·웹앱 제작 샘플","",r.headline,...r.lines,"",
      "실제 접수·비용·일정은 이용할 기관 또는 제작처의 안내를 확인하세요."].join("\n");
  }
  function refreshRestore(){restore.disabled=!readStored();}
  if(!new URLSearchParams(location.search).has("preset"))restoreDraft(false);
  draw();refreshRestore();
  for(const el of document.querySelectorAll("[data-runtime]"))el.hidden=false;
  save.addEventListener("click",()=>{
    try{
      localStorage.setItem(key,JSON.stringify({version:1,slug:config.slug,state:api.getState()}));
      refreshRestore();status.textContent="현재 입력을 이 기기에 보관했습니다.";
    }catch{status.textContent="이 기기에 저장할 수 없습니다. 현재 화면에서 계속 이용하거나 결과 파일을 받을 수 있습니다.";}
  });
  restore.addEventListener("click",()=>restoreDraft());
  download.addEventListener("click",()=>{
    if(!api.result().valid)return;
    const url=URL.createObjectURL(new Blob(["\uFEFF"+memo()],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download="가상예시_"+config.app+".txt";
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
    status.textContent="결과 텍스트 파일을 브라우저 다운로드로 보냈습니다.";
  });
  bridge.addEventListener("click",()=>{
    if(!api.result().valid)return;
    try{
      sessionStorage.setItem(transfer,JSON.stringify({text:memo(),created:new Date().toISOString()}));
      const url=new URL("../#application",location.href);
      const input=new URLSearchParams(location.search);
      for(const k of ["utm_source","utm_campaign"]){const val=input.get(k);if(val && /^[a-z0-9_]{1,50}$/.test(val))url.searchParams.set(k,val);}
      location.assign(url.href);
    }catch{status.textContent="이 탭에 결과를 담을 수 없습니다. 결과 파일을 내려받아 확인하세요.";}
  });
  jump.addEventListener("click",()=>{h.focus();h.scrollIntoView({block:"center"});});
  clear.addEventListener("click",()=>{confirmBox.showModal();select("[data-delete-cancel]").focus();});
  select("[data-delete-cancel]").addEventListener("click",()=>confirmBox.close());
  confirmBox.addEventListener("close",()=>clear.focus());
  select("[data-delete-ok]").addEventListener("click",()=>{
    let success=true;
    try{localStorage.removeItem(key);sessionStorage.removeItem(transfer);}catch{success=false;}
    api.setState(null);draw();refreshRestore();confirmBox.close();
    status.textContent=success?"이 앱의 입력과 기기에 보관한 초안을 초기화했습니다.":"화면을 초기화했습니다. 기기에 저장된 초안 삭제는 확인되지 않았습니다.";
  });
})();
