import{a as e,c as t,d as n,f as r,g as i,h as a,i as o,l as s,m as c,o as l,p as u,r as d,s as f,t as p,u as m}from"./redigering-7kj8Xd7S.js";var h=Object.assign({"../assets/logos/drammen.webp":i,"../assets/logos/mjondalen.webp":a,"../assets/logos/ntnui.webp":c,"../assets/logos/ready.webp":u,"../assets/logos/roa.webp":r,"../assets/logos/sarpsborg.webp":n,"../assets/logos/solberg.webp":m,"../assets/logos/stabaek.webp":s,"../assets/logos/ullern.webp":t,"../assets/logos/ulleval.webp":f}),g=e=>h[`../${e.logo}`]||``,_=l.lag,v=e.spillere;p(_,v);var y=Object.fromEntries(_.map(e=>[e.slug,e])),b=document.getElementById(`app`),x={fane:`lag`,valgtLag:_[0]?.slug,sorter:{felt:`posisjon`,retning:1}},S=e=>{let t=Math.max(1,Math.min(5,(e-45)/7)),n=Math.floor(t),r=t-n>=.5;return`★`.repeat(n)+(r?`½`:``)+`☆`.repeat(5-n-!!r)},C=e=>`hsl(${Math.max(0,Math.min(1,(e-35)/50))*120}, 85%, 55%)`,w=e=>e==null?``:`<span class="verdi" style="background:${C(e)}">${e}</span>`,T=e=>`<span class="pos pos-${e}">${o[e]}</span>`,E=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),D=[`fart`,`skudd`,`pasning`,`teknikk`,`forsvar`,`utholdenhet`],O=[`refleks`,`plassering`,`utkast`],k={fart:`FAR`,skudd:`SKU`,pasning:`PAS`,teknikk:`TEK`,forsvar:`FOR`,utholdenhet:`UTH`,refleks:`REF`,plassering:`PLA`,utkast:`UTK`};function A(e){let{felt:t,retning:n}=x.sorter,r=e=>t===`posisjon`?d.indexOf(e.posisjon)*100+e.nr:t in e.ferdigheter||D.includes(t)||O.includes(t)?e.ferdigheter[t]??-1:[`kamper`,`mal`,`malgivende`,`utvisningsmin`].includes(t)?e.sesong[t]:t===`karriere`?e.karriere?.seniorKamper??0:t===`lag`?y[e.lag].tabell?.plass??99:e[t];return[...e].sort((e,t)=>{let i=r(e),a=r(t);return(typeof i==`string`?i.localeCompare(a,`nb`):i-a)*n})}function j(e,t=!1){let n=[[`posisjon`,`POS`],[`nr`,`NR`],[`navn`,`NAVN`],...t?[[`lag`,`LAG`]]:[],[`alder`,`ALDER`],[`total`,`TOT`],...D.map(e=>[e,k[e]]),...O.map(e=>[e,k[e]]),[`kamper`,`K`],[`mal`,`M`],[`malgivende`,`A`],[`utvisningsmin`,`UM`],[`karriere`,`KARRIERE`]],r=e=>x.sorter.felt===e?x.sorter.retning>0?` ▲`:` ▼`:``;return`<div class="tabellboks"><table><thead><tr>${n.map(([e,t])=>`<th class="${e===`navn`||e===`lag`||e===`posisjon`?``:`tall`}" data-sorter="${e}" style="cursor:pointer">${t}${r(e)}</th>`).join(``)}</tr></thead><tbody>${A(e).map(e=>{let n=e.ferdigheter,r=e.karriere;return`<tr>
      <td>${T(e.posisjon)}</td>
      <td class="tall">${e.nr??``}</td>
      <td>${E(e.navnEndret?e.kortnavn:e.navn)}${e.kaptein?`<span class="kaptein">C</span>`:``} <span style="color:var(--dim)">${E(e.land||``)}</span></td>
      ${t?`<td>${E(y[e.lag].kort)}</td>`:``}
      <td class="tall">${e.alder??``}</td>
      <td class="tall">${w(e.total)}</td>
      ${D.map(e=>`<td class="tall">${w(n[e])}</td>`).join(``)}
      ${O.map(e=>`<td class="tall">${w(n[e])}</td>`).join(``)}
      <td class="tall">${e.sesong.kamper}</td><td class="tall">${e.sesong.mal}</td><td class="tall">${e.sesong.malgivende}</td><td class="tall">${e.sesong.utvisningsmin}</td>
      <td class="tall" title="Seniorkamper / mål / målgivende, landskamper">${r?`${r.seniorKamper} / ${r.seniorMal} / ${r.seniorMalgivende}${r.landskamper?` · ${r.landskamper} LK`:``}`:`–`}</td>
    </tr>`}).join(``)}</tbody></table></div>`}function M(){let e=_.map(e=>`
    <button class="lagkort ${e.slug===x.valgtLag?`valgt`:``}" data-lag="${e.slug}">
      <img src="${g(e)}" alt="" />
      <div class="navn">${E(e.navn)}</div>
      <div class="stjerner">${S(e.totalverdi)}</div>
      <div class="drakter"><span class="drakt" style="background:${e.hjemme.drakt}" title="Hjemme"></span><span class="drakt" style="background:${e.borte.drakt}" title="Borte"></span></div>
      <div class="info">${e.tabell?`${e.tabell.plass}. plass · ${e.tabell.poeng} p`:``}</div>
    </button>`).join(``),t=y[x.valgtLag],n=v.filter(e=>e.lag===t.slug),r=n.find(e=>e.kaptein),i=t.trenere.filter(e=>/trener/i.test(e.rolle)).map(e=>`${E(e.navn)} (${E(e.rolle.toLowerCase())})`).join(`, `),a=t.tabell;return`
    <div class="lagrutenett">${e}</div>
    <div class="laghode">
      <img src="${g(t)}" alt="" />
      <div>
        <div class="stor">${E(t.navn)} <span style="color:var(--gul)">${E(t.kort)}</span></div>
        <div class="detaljer">
          ${E(t.klubb)} · Hjemmebane: <b>${E(t.bane)}</b><br />
          ${a?`Tabell: <b>${a.plass}. plass</b>, ${a.kamper} kamper, ${a.seire}-${a.uavgjort}-${a.tap}, mål ${a.malFor}-${a.malMot}, <b>${a.poeng} poeng</b><br />`:``}
          Lagstyrke: <span class="stjerner">${S(t.totalverdi)}</span> (snitt beste 11: <b>${t.totalverdi}</b>) · Kaptein: <b>${E(r?.navn||`–`)}</b> · Spillere: <b>${n.length}</b><br />
          Trenere: ${i||`–`}
        </div>
      </div>
    </div>
    <h2>Tropp</h2>
    ${j(n)}`}function N(){let e=_.map(e=>{let t=e.tabell||{};return`<tr><td class="tall">${t.plass??``}</td><td><img src="${g(e)}" style="width:20px;height:20px;vertical-align:middle;margin-right:6px">${E(e.navn)}</td>
      <td class="tall">${t.kamper??``}</td><td class="tall">${t.seire??``}</td><td class="tall">${t.uavgjort??``}</td><td class="tall">${t.tap??``}</td>
      <td class="tall">${t.malFor??``}-${t.malMot??``}</td><td class="tall"><b>${t.poeng??``}</b></td>
      <td class="tall">${w(e.totalverdi)}</td><td class="stjerner">${S(e.totalverdi)}</td></tr>`}).join(``);return`<h2>Serietabell 2026/27 (per ${new Date(l.hentet).toLocaleDateString(`nb-NO`)})</h2>
    <div class="tabellboks"><table><thead><tr><th class="tall">#</th><th>LAG</th><th class="tall">K</th><th class="tall">V</th><th class="tall">U</th><th class="tall">T</th><th class="tall">MÅL</th><th class="tall">P</th><th class="tall">STYRKE</th><th>STJERNER</th></tr></thead><tbody>${e}</tbody></table></div>
    <p class="merknad">Lagstyrken er snittet av totalverdien til de 11 beste spillerne i troppen. Den skal stemme omtrent med tabellplasseringen. Reglene ligger i <code>src/data/ferdighetsregler.js</code>.</p>`}function P(){b.innerHTML=`<div class="fane">${[[`lag`,`Lag og tropper`],[`tabell`,`Tabell og lagstyrke`],[`alle`,`Alle spillere`]].map(([e,t])=>`<button data-fane="${e}" class="${x.fane===e?`aktiv`:``}">${t}</button>`).join(``)}</div>
    ${x.fane===`lag`?M():x.fane===`tabell`?N():`<h2>Alle spillere (${v.length})</h2>${j(v,!0)}`}`}b.addEventListener(`click`,e=>{let t=e.target.closest(`[data-fane]`),n=e.target.closest(`[data-lag]`),r=e.target.closest(`[data-sorter]`);if(t)x.fane=t.dataset.fane;else if(n)x.valgtLag=n.dataset.lag;else if(r){let e=r.dataset.sorter;x.sorter={felt:e,retning:x.sorter.felt===e?-x.sorter.retning:[`navn`,`posisjon`,`nr`,`lag`].includes(e)?1:-1}}else return;P()}),document.getElementById(`kilde`).textContent=`Data: ${l.kilde} · hentet ${new Date(l.hentet).toLocaleString(`nb-NO`)} · ${_.length} lag, ${v.length} spillere`,P(),window.addEventListener(`keydown`,e=>{e.key===`Escape`&&(window.location.href=`./index.html`)});