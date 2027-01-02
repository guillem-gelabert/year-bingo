<script setup>
defineProps({state:{type:Object,required:true}})
</script>
<template>
<div class="game-sheet editor-sheet" :data-reviews="state.reviewsEnabled ? 'on' : undefined">
    <aside class="edition-ad">
      <img class="edition-art" srcset="/art/private-edition-small.webp 150w, /art/private-edition.webp 316w" sizes="(max-width: 760px) 50px, min(22vw, 316px)" src="/art/private-edition.webp" width="316" height="767" alt="Edició privada">
      <span class="edition-caption" aria-hidden="true">Edició<br>privada</span>
      <div class="deadline"><b>Temps per editar</b><output :data-clock="state.times.edit"></output></div>
      <b class="imprint">2027.bingo</b>
    </aside>
    <section class="editor-ticket">
      <header class="editor-head">
        <div class="editor-title">
          <h1><span class="display-ink">El meu cartó</span></h1>
          <p class="byline"><b>Nom:</b> <span class="signature-line"><span class="signed-name">{{ state.me.name }}</span></span></p>
        </div>
        <img class="hall-mark" src="/art/swallow.webp" alt="" width="190" height="195">
      </header>
      <div class="entry-grid"><label v-for="n in 9" :key="n" class="entry"><span class="number">{{ n }}</span>
        <textarea :data-n="n" :aria-describedby="state.reviewsEnabled ? 'review-'+n : undefined" :aria-label="'Predicció '+n" maxlength="500" rows="3" :value="state.squares.find(s=>s.n===n)?.text || ''"></textarea>
        <span v-if="state.reviewsEnabled" :id="'review-'+n" class="prediction-feedback" aria-live="polite"></span>
      </label></div>
      <p v-if="state.reviewsEnabled" class="review-credit">OpenAI valora si cada predicció és clara i probable.</p>
      <div class="ticket-end"><span class="dot-rule"></span><span id="saved" role="status"></span><span class="dot-rule"></span><img src="/art/scissors.webp" alt=""></div>
    </section>
  </div>
</template>
