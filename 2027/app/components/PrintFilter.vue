<script setup>
import {letterpress} from "../../shared/letterpress.js";
</script>
<template>
<svg class="filter-definitions" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs v-html="letterpress" />
</svg>
</template>
