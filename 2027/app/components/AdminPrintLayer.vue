<template>
<svg class="admin-print-layer" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs><filter id="toner-transfer" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".73 .83" numOctaves="1" seed="7"/>
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4 0 0 0 -2.05"/>
    </filter></defs>
    <rect width="100%" height="100%" filter="url(#toner-transfer)"/>
  </svg>
</template>
