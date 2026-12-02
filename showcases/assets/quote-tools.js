(() => {
  "use strict";
  const fmt = (value, digits=2) => value.toLocaleString("ko-KR", {maximumFractionDigits:digits});
  const presets = {
    print: [
      {key:"business-card", label:"명함", width:90, height:50},
      {key:"sticker", label:"스티커", width:60, height:60},
      {key:"flyer", label:"전단", width:148, height:210}
    ],
    box: [
      {key:"tuck", label:"단상자", width:100, depth:60, height:40},
      {key:"mailer", label:"슬리브형", width:120, depth:80, height:40},
      {key:"shipping", label:"택배형", width:200, depth:140, height:90}
    ],
    runs:[
      {key:"booklet",label:"안내 책자",pa:17,qa:50,pb:17,qb:50},
      {key:"catalog",label:"상품 카탈로그",pa:32,qa:100,pb:40,qb:100},
      {key:"manual",label:"설명서",pa:16,qa:150,pb:24,qb:100}
    ]
  };
  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text!==undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function mount(config, root, changed) {
    const mode = config.mode;
    const family = presets[mode];
    const form = node("form");
    form.addEventListener("submit", e => e.preventDefault());
    root.append(form);
    const inputs = {};
    const labels = {};
    function section(label,small=false) {
      const field = node("fieldset");
      field.append(node("legend",label));
      const grid = node("div",undefined,small?"fields-small":"fields");
      field.append(grid); form.append(field); return grid;
    }
    function addField(grid, key, label, options) {
      const wrap = node("label");
      wrap.append(node("span",label,"label"));
      const input = node(options.choices ? "select" : "input");
      if (options.choices) {
        for (const [value, name] of options.choices) {
          const opt=node("option",name);opt.value=value;input.append(opt);
        }
      } else {
        input.type="number";input.min=String(options.min);
        input.max=String(options.max);input.step=String(options.step ?? 1);
        input.required=true;input.inputMode=options.step===0.1?"decimal":"numeric";
      }
      input.name=key;inputs[key]=input;labels[key]=label;
      wrap.append(input);grid.append(wrap);return input;
    }
    const productGrid = section(mode==="runs"?"책자 용도":"제작 품목");
    const kind=addField(productGrid,"kind","예시 유형",{choices:family.map(x=>[x.key,x.label])});
    const size={min:1,max:3500,step:0.1};
    const count={min:1,max:1000000};
    const bind=[["saddle","중철 · 4면 단위"],["perfect","무선 · 짝수 면 예시"]];
    if (mode==="runs") {
      for (const key of ["a","b"]) {
        const g=section("제작안 "+key.toUpperCase(),true);
        addField(g,"bind"+key,"제본 방식",{choices:bind});
        addField(g,"p"+key,"본문 페이지",{min:1,max:2000});
        addField(g,"q"+key,"제작 부수",count);
      }
    } else {
      const g=section(mode==="print"?"재단 후 규격":"내용물 치수",true);
      addField(g,"width","가로 (mm)",size);
      if (mode==="box") addField(g,"depth","세로 (mm)",size);
      addField(g,"height",mode==="box"?"높이 (mm)":"세로 (mm)",size);
      const aux=section("제작 조건",true);
      addField(aux,"allow",mode==="print"?"면당 도련 (mm)":"면당 여유 (mm)",{min:0,max:mode==="print"?10:100,step:0.1});
      addField(aux,"qty","요청 수량",count);
      if (mode==="print") addField(aux,"sides","인쇄 면",{choices:[["one","단면"],["two","양면"]]});
    }
    const explain={
      print:"작업 크기 = 재단 크기 + 양쪽 도련. 원고 해상도는 300ppi를 예시로 계산합니다.",
      box:"최소 내부 치수 = 내용물 치수 + 양쪽 여유. 내장재·접힘·재질 두께는 실물과 도면으로 확인합니다.",
      runs:"본문 양면 기준입니다. 중철은 4면, 무선은 2면 단위로 올린 예시로, 표지와 공정 로스는 별도입니다."
    };
    form.append(node("p",explain[mode],"footnote"));
    const first = family[0];
    const requested = new URLSearchParams(location.search).get("preset");
    const picked=family.find(x=>x.key===requested)||first;
    function usePreset(p) {
      inputs.kind.value=p.key;
      if (mode==="runs") {
        for (const key of ["pa","qa","pb","qb"]) inputs[key].value=p[key];
        inputs.binda.value="saddle";inputs.bindb.value="perfect";
      } else {
        for (const key of ["width","depth","height"]) if(inputs[key]) inputs[key].value=p[key];
        inputs.allow.value=mode==="print"?2:5;inputs.qty.value=100;
        if(inputs.sides)inputs.sides.value="one";
      }
    }
    function getState() {
      return Object.fromEntries(Object.entries(inputs).map(([k,el])=>[k,el.value]));
    }
    function setState(saved) {
      usePreset(picked);
      if (!saved || typeof saved!=="object") return;
      for (const [key,el] of Object.entries(inputs)) {
        const value=saved[key];
        if (typeof value!=="string"||value.length>30)continue;
        if(el.tagName==="SELECT" && !Array.from(el.options).some(x=>x.value===value))continue;
        const previous=el.value;el.value=value;
        if(el.type==="number" && (!el.validity.valid||!Number.isFinite(el.valueAsNumber)))el.value=previous;
      }
    }
    function result() {
      const bad=Object.entries(inputs).find(([,e])=>!e.validity.valid);
      if (bad) {
        const [key,e]=bad;
        return {valid:false,headline:labels[key]+" 확인",lines:["허용 범위 "+e.min+"~"+e.max+" 안에서 값을 입력하세요."]};
      }
      const v=getState(), product=family.find(x=>x.key===v.kind).label;
      if(mode==="print") {
        const fullW=+v.width+2*+v.allow, fullH=+v.height+2*+v.allow;
        return {valid:true,headline:fmt(fullW)+" × "+fmt(fullH)+" mm",lines:[
          product+" · 재단 "+fmt(+v.width)+" × "+fmt(+v.height)+" mm · 면당 도련 "+fmt(+v.allow)+" mm",
          "300ppi 작업 이미지 예시 "+fmt(Math.ceil(fullW*300/25.4),0)+" × "+fmt(Math.ceil(fullH*300/25.4),0)+" px",
          (v.sides==="two"?"양면":"단면")+" · 요청 수량 "+fmt(+v.qty,0)+"개","실제 도련과 파일 규격은 제작처의 작업 지침을 확인하세요."]};
      }
      if(mode==="box") {
        const dims=[v.width,v.depth,v.height].map(n=>Number(n)+2*Number(v.allow));
        const volume=dims.reduce((a,b)=>a*b,1)/1000000;
        return {valid:true,headline:dims.map(n=>fmt(n)).join(" × ")+" mm",lines:[
          product+" · 면당 여유 "+fmt(+v.allow)+" mm · 최소 내부 규격","상자 하나의 내부 공간 "+fmt(volume,3)+" L",
          "요청 수량 "+fmt(+v.qty,0)+"개","외경·칼선·완충재 조건은 패키지 제작처에서 확정합니다."]};
      }
      function run(key) {
        const step=v["bind"+key]==="saddle"?4:2, pages=+v["p"+key],copies=+v["q"+key];
        const actual=Math.ceil(pages/step)*step;
        return {sheets:actual/2*copies,line:"안 "+key.toUpperCase()+" · "+(step===4?"중철":"무선")+" · "+pages+"p → "+actual+"p (빈 면 "+(actual-pages)+"p) · "+fmt(copies,0)+"부 · 본문 "+fmt(actual/2*copies,0)+"낱장"};
      }
      const a=run("a"),b=run("b"),diff=a.sheets-b.sheets;
      const headline=diff===0?"두 안의 본문 낱장 수가 같습니다":"안 "+(diff>0?"A":"B")+"가 "+fmt(Math.abs(diff),0)+"낱장 더 필요합니다";
      return {valid:true,headline,lines:[product,a.line,b.line,"완성 판형 기준의 본문 낱장 환산입니다. 실제 인쇄용 원지 수와 견적은 판배열·표지·로스율로 달라집니다."]};
    }
    kind.addEventListener("change",()=>{usePreset(family.find(p=>p.key===kind.value)||first);changed();});
    form.addEventListener("input",e=>{if(e.target!==kind)changed();});
    form.addEventListener("change",e=>{if(e.target!==kind)changed();});
    setState(null);
    return {getState,setState,result};
  }
  window.YHQuoteTools={mount};
})();
