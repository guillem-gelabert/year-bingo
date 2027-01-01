<script setup>
const poster = useRequestEvent()?.context.poster
if (poster) useHead({title:'2027.bingo · Bingo de l’any', link:[{rel:'stylesheet', href:'/portada.css'}]})
</script>
<template>
  <div v-if="poster">
    <PrintFilter />
    <main><h1><img src="/art/portada.webp" width="320" height="694" alt="Bingo de l’any 2027. 2027.bingo."></h1></main>
  </div>
  <GameSheet v-else />
</template>
