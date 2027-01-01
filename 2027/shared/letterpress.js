export const letterpress = `<filter id="letterpress" color-interpolation-filters="sRGB" x="-1%" y="-1%" width="102%" height="102%">
      <feTurbulence type="fractalNoise" baseFrequency=".14 .21" numOctaves="2" seed="27" result="edgeNoise"/>
      <feDisplacementMap in="SourceGraphic" in2="edgeNoise" scale="2.35" xChannelSelector="R" yChannelSelector="G" result="ink"/>
      <feTurbulence type="fractalNoise" baseFrequency=".73 .83" numOctaves="1" seed="7" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4 0 0 0 3.05" result="coverage"/>
      <feComposite in="ink" in2="coverage" operator="in"/>
    </filter>`;
