function el(tag,attrs,...nodes){
  const names={className:"class",strokeWidth:"stroke-width",strokeLinecap:"stroke-linecap",strokeLinejoin:"stroke-linejoin"}
  return "<"+tag+" "+Object.entries(attrs||{}).filter(([k])=>k!=="key").map(([k,v])=>(names[k]||k)+'="'+v+'"').join(" ")+">"+nodes.join("")+"</"+tag+">"
}
    const icon = (paths, size = 18) => el("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
      ...paths.map((d, i) => el("path", { key: i, d })));
    const I = {
      storefront:["M4 10v10h16V10M2 10l3-7h14l3 7M2 10q2.5 5 5 0 2.5 5 5 0 2.5 5 5 0 2.5 5 5 0M10 20v-5h5v5"],
      notes:["M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4"],secure:["M12 3l8 3v6q0 5-8 9-8-4-8-9V6ZM8 12l3 3 5-6"],radar:["M20 10a8.5 8.5 0 1 1-6-6M16 12a4 4 0 1 1-4-4M12 12l9-9"],
      home:["M3.5 9.5 12 3l8.5 6.5V20a1 1 0 0 1-1 1H15v-7H9v7H4.5a1 1 0 0 1-1-1Z"],
      history:["M3 10a9 9 0 1 1 2.4 8.1M3 4v6h6","M12 7v5l3.5 2"],
      graph:["M3 3v17h18","M8 15v-4m5 4V6m5 9V9"],
      panel:["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z","M9 4v16"],
      air:["M2 13l8-4V4a2 2 0 1 1 4 0v5l8 4v2l-8-1v4l2.5 2v1L12 20l-4.5 1v-1l2.5-2v-4l-8 1Z"],
      pie:["M20.7 14a9 9 0 1 1-11-11v11Z","M13 2a9 9 0 0 1 9 9h-9Z"],
      bell:["M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0M12 3V1.7"],
      more:["M6 9l6 6 6-6"],
      slide:["M3 4h18v13H3ZM12 17v5M7 21l5-3 5 3M7 13l3-4 3 2 4-4"],
      chat: ["M8 19H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-4 3z","M8 11.5h.1m3.9 0h.1m3.9 0h.1"],
      plug: ["M14 3v5m5-5v5M11 8h11v2a5.5 5.5 0 0 1-11 0z","M16.5 15.5V18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-3M2 10h6v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM5 10V6"],
      mail:["M3 5h18v14H3zM3 6l9 7 9-7"],
      folder:["M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10H3z"],
      people:["M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM2 20a6 6 0 0 1 12 0M16 5a4 4 0 0 1 0 7M17 15q5 0 5 5"],
      meeting:["M3 5h18v13H3zM12 18v3M8 21h8M7 10h10M7 14h6"],
      tools:["M21 7l-4 4-4-4 4-4a6 6 0 0 0-8 7L3 16a3 3 0 0 0 4 4l6-6a6 6 0 0 0 8-7z"],
      bag:["M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4"],
      grid: ["M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
      shelf: ["M3 4h4v16H3zM10 4v16M14 5l4-1 4 15-4 1z"],
      search: ["M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zM16 16l5 5"],
      clock: ["M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2"],
      arrow: ["M5 19 18 6M6 6h12v12"],
      right: ["m9 6 6 6-6 6"],
      plus: ["M4 12h16M12 4v16"],
      doc: ["M7 3h7l4 4v14H7z", "M14 3v4h4", "M10 12h5", "M10 16h5"],
      book: ["M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z", "M19 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"],
      spark: ["M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z", "M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"],
      plane: ["M10.5 13.5L3 11l18-8-8 18-2.5-7.5z"],
      receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6", "M9 12h6"],
      cal: ["M4 6h16v14H4z", "M8 3v4", "M16 3v4", "M4 10h16"],
      seal: ["M12 3a4 4 0 0 1 4 4c0 2-1.5 3-1.5 5h-5C9.5 10 8 9 8 7a4 4 0 0 1 4-4z", "M6 16h12v3H6z", "M5 21h14"],
      tag: ["M4 5h9l7 7-7 7H4z", "M8.5 9.5h.01"],
      ticket: ["M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z", "M13 7v12"],
      ext: ["M14 4h6v6", "M20 4l-9 9", "M18 14v6H4V6h6"],
      refresh: ["M20 11a8 8 0 1 0-2.3 5.7", "M20 5v6h-6"],
    };
    function glyph(i,size=84){
      const path=(d,fill="none",extra={})=>el("path",{d,fill,...extra});
      const circle=(cx,cy,r,fill)=>el("circle",{cx,cy,r,fill});
      const c=["#ee8378","#edaa45","#a68add","#5cbea8"][i],w="#FFFCF4",ink="#252333";
      const glyphs=[
        [path("M15 36H63V66H15Z",w),path("M21 16H57L68 33H10Z",c),
          path("M10 33h58v3a7.25 7.25 0 0 1-14.5 0 7.25 7.25 0 0 1-14.5 0 7.25 7.25 0 0 1-14.5 0 7.25 7.25 0 0 1-14.5 0Z",w),
          path("M31 16l-6 17M47 16l7 17M39 16v17M20 49h14v10H20ZM42 66V49h13v17M10 66H67"),
          path("M54 26C54 9 78 9 78 26C78 34 66 44 66 44S54 34 54 26Z",ink),circle(66,25,4,w)],
        [path("M11 23Q11 16 18 16H52Q59 16 59 23V64Q59 71 52 71H18Q11 71 11 64Z",w),
          path("M23 19V11H29Q35 2 41 11H47V19Z",c),path("M21 32l3 3 6-7M35 32h15M21 45l3 3 6-7M35 45h10M21 59h17"),
          path("M40 67l4-12 25-28 8 8-25 28Z",c),path("M44 55l8 8M65 32l8 7M40 67l7-2-5-5Z",ink)],
        [path("M7 17Q7 9 15 9H51Q59 9 59 17V40Q59 48 51 48H28L16 58V48Q7 48 7 40Z",w),
          path("M19 22h28M19 31h14"),path("M54 25Q66 34 76 34V45Q76 63 54 75Q32 63 32 45V34Q44 34 54 25Z",c),
          path("M44 48l8 8 13-15","none",{strokeWidth:4})],
        [circle(39,43,31,w),circle(39,43,22,c),circle(39,43,12,w),path("M39 9v8M39 69v8M6 43h7M64 43h8M39 43l27-27"),
          path("M56 26l1-11 13-9-1 10 9 1-11 10Z",ink),circle(39,43,3.3,ink)]
      ];
      return el("svg",{viewBox:"0 0 84 84",width:size,height:size,className:"bp-art",stroke:ink,fill:"none",strokeWidth:2.35,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},
          el("g",{transform:"rotate("+[-7,7,-6,4][i]+" 42 42)"},...glyphs[i]));
    }
