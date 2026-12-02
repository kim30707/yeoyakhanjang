(() => {
  "use strict";
  const section=document.querySelector("[data-field-bridge]");
  if(!section)return;
  const key="yh-field-brief:"+section.dataset.fieldBridge;
  const output=section.querySelector("[data-field-text]"),status=section.querySelector("[data-field-note]");
  const get=section.querySelector("[data-field-load]"),clear=section.querySelector("[data-field-forget]");
  function prior(){
    try{
      const s=JSON.parse(sessionStorage.getItem(key)||"null");
      return s&&typeof s.text==="string"&&s.text.startsWith("가상 예시")?s.text.slice(0,10000):"";
    }catch{return "";}
  }
  function update(){const available=Boolean(prior());get.hidden=!available;clear.hidden=!available;if(available)status.textContent="이 탭에 앱에서 가져온 결과가 있습니다.";}
  get.addEventListener("click",()=>{const text=prior();if(text){output.textContent=text;output.hidden=false;status.textContent="앱에서 만든 참고 메모를 열었습니다.";output.focus();}else{status.textContent="불러올 앱 결과가 없습니다.";}});
  clear.addEventListener("click",()=>{try{sessionStorage.removeItem(key);}catch{status.textContent="이 탭의 기록을 지울 수 없습니다.";return;}output.textContent="";output.hidden=true;get.hidden=true;clear.hidden=true;status.textContent="이 탭에서 가져온 결과를 지웠습니다.";section.querySelector("a")?.focus();});
  update();
})();
