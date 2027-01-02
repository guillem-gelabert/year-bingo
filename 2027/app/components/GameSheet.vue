<script setup>
const props = defineProps({ admin: Boolean, rules: Boolean })
const editor=useRequestEvent()?.context.editor
useHead({
  title: props.admin ? 'Administració · 2027.bingo' : props.rules ? 'Com s’hi juga · 2027.bingo' : undefined,
  link: [{rel:'stylesheet', href:'/page.css'}, {rel:'stylesheet', href:'/sheets.css'}],
  script: [{type:'module', src:'/game.js'}]
})
</script>
<template>
  <div>
    <PrintFilter />
    <a class="skip" href="#paper">Salta al contingut</a>
    <main id="paper" tabindex="-1" :class="{'admin-page':admin,'rules-page':rules,'editor-page':editor && !rules && !admin}">
      <template v-if="rules">
        <RulesCopy />
        <footer class="foot"><a href="/?portada">2027.bingo</a><a href="/joc">La partida</a></footer>
      </template>
      <template v-else-if="editor">
        <EditorSheet :state="editor" />
        <footer class="foot"><a href="/?portada">2027.bingo</a><a href="/joc">La partida</a><a v-if="editor.me.admin" href="/admin">Administració</a><button id="logout">Surt</button></footer>
      </template>
      <p v-else>Carregant el cartó…</p>
    </main>
    <div id="notice" role="status" aria-live="polite"></div>
    <AdminPrintLayer v-if="admin || (editor && !rules)" />
  </div>
</template>
