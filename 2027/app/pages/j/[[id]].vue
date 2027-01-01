<script setup>
const invite = useRequestEvent()?.context.invitation
if (invite) {
  const base = 'https://2027.bingo'
  const image = base + '/cards/' + invite.slug + '.png?v=3'
  const title = 'Cartó de ' + invite.name + ' · 2027.bingo'
  const alt = 'Invitació personal per a ' + invite.name
  const description = 'El teu cartó per al bingo de l’any.'
  useSeoMeta({title, ogTitle:title, ogUrl:base+'/j/'+invite.slug, ogType:'website',
    ogSiteName:'2027.bingo', ogLocale:'ca_ES', ogDescription:description, ogImage:image,
    ogImageType:'image/png', ogImageWidth:1200, ogImageHeight:630, ogImageAlt:alt,
    twitterCard:'summary_large_image', twitterTitle:title, twitterDescription:description,
    twitterImage:image, twitterImageAlt:alt})
}
</script>
<template><GameSheet /></template>
