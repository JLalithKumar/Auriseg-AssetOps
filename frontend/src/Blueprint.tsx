// Isometric artwork built from a shared grid and three hardware components.
export function Blueprint() {
  return <svg className="blueprint" viewBox="0 0 600 417" aria-hidden="true">
    <defs>
      <pattern id="mesh" width="88" height="50" patternUnits="userSpaceOnUse">
        <path d="M0 0 88 50M88 0 0 50" fill="none" stroke="#8395f7" strokeOpacity=".19" />
      </pattern>
      <linearGradient id="screen" x2="1" y2="1">
        <stop stopColor="#4a54ce"/><stop offset="1" stopColor="#161d52"/>
      </linearGradient>
      <linearGradient id="metal" x2=".9" y2=".4">
        <stop stopColor="#f0f4ff"/><stop offset="1" stopColor="#8697ff"/>
      </linearGradient>
      <linearGradient id="edge">
        <stop stopColor="#5966dc"/><stop offset="1" stopColor="#31378b"/>
      </linearGradient>
      <g id="unit" strokeLinejoin="round" stroke="#b3bfff" strokeWidth="1.2">
        <path d="M0 0 89 51v31L0 31Z" fill="url(#edge)" />
        <path d="M89 51 164 8v31L89 82Z" fill="#212869"/>
        <path d="M0 0 75-43 164 8 89 51Z" fill="url(#metal)" />
        <path d="m12 18 28 16" stroke="#161d52" strokeWidth="5" />
        <path d="m55 42 6 3m5 3 6 3" stroke="#73ffe0" strokeWidth="4" />
        {Array.from({length: 9}, (_, i) => <path key={i} d={'M' + (103 + i*5) + ' ' + (52-i*2.87) + 'v13'} opacity=".4"/>)}
      </g>
    </defs>
    <rect width="600" height="417" fill="url(#mesh)"/>
    <g stroke="#8a9aff" strokeWidth="1.8" fill="none" strokeLinejoin="round">
      <path d="M16 157 178 64 349 163M60 318l109 63 308-177 101 58M159 208l202 116 126-73 58 33" strokeDasharray="5 6"/>
      <path d="M226 197 358 121 448 173M259 296 391 372 558 276" stroke="#65f4d0"/>
    </g>
    {[[16,157],[178,64],[578,262],[391,372],[558,276],[169,381]].map(([x,y]) =>
      <circle key={x} cx={x} cy={y} r="4.5" fill="#8bf8dd" stroke="#73f6e2" strokeOpacity=".15" strokeWidth="10"/>)}
    <g transform="translate(370 111)">
      {[74,37,0].map(y=><use key={y} href="#unit" y={y}/>)}
      <path d="m55 4 21-12 30 17-21 12Z" fill="#606de0"/>
    </g>
    <g strokeLinejoin="round" stroke="#c2ccff" strokeWidth="1.4">
      <path d="m45 260 192 111 123-71-192-110Z" fill="#141945" stroke="#515caa"/>
      <path d="m46 247 191 110 123-71v9l-123 71L46 256Z" fill="url(#edge)"/>
      <path d="m46 247 124-71 190 110-123 71Z" fill="url(#metal)" />
      <path d="M165 176 154 45l7-4q5-2 11 2l176 102 12 141-8 4Z" fill="#a8b7ff"/>
      <g transform="matrix(1 .577 .08 1 154 43)">
        <rect width="188" height="134" rx="6" fill="#171d50"/>
        <rect x="8" y="9" width="172" height="115" rx="3" fill="url(#screen)" stroke="#6475d6"/>
        <g stroke="none">
          <rect x="20" y="23" width="38" height="88" rx="3" fill="#1a225b"/>
          {[0,1,2,3,4].map(i=><rect key={i} x="28" y={35+i*13} width="21" height="4" rx="2" fill={i?'#6d7cd6':'#6de9d7'}/>)}
          <rect x="67" y="23" width="100" height="48" rx="3" fill="#c4ccff"/>
          <path d="M75 57 93 43l14 6 17-14 11 10 23-13" fill="none" stroke="#5b60e9" strokeWidth="4"/>
          {[15,23,18,30,25,33,20,27].map((h,i)=><rect key={i} x={68+i*13} y={111-h} height={h} width="8" fill={i===3?'#71f4da':'#828fff'}/>)}
        </g>
      </g>
      <g transform="matrix(1 .577 -1 .577 166 191)" stroke="none">
        {Array.from({length:5},(_,r)=>Array.from({length:13},(_,c)=>
          <rect key={c} x={c*13} y={r*11} width="11" height="9" rx="1.5" fill="#37458e"/>))}
        <rect x="56" y="63" width="54" height="28" rx="3" fill="#9daaf5" stroke="#7889db"/>
      </g>
    </g>
    <g transform="translate(450 287)">
      <circle r="34" fill="#17214d" stroke="#73efd5" strokeWidth="2"/>
      <circle r="26" fill="#73efd5"/>
      <path d="m-12 0 8 8 16-17" fill="none" stroke="#16254b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
  </svg>
}
