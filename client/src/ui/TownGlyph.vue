<template>
  <svg class="town-glyph" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
    <template v-if="name==='list' || name==='rules'">
      <path fill="#49283b" d="M3 2h4V1h6v1h4v16H3z"/>
      <path fill="#e6874a" d="M4 3h12v14H4z"/>
      <path fill="#fffbee" d="M5 4h10v12H5z"/>
      <path fill="#744132" d="M7 2h6v3H7zM9 7h5v1H9zm0 3h5v1H9zm0 3h4v1H9z"/>
      <path fill="#ffce54" d="M8 2h4v2H8z"/>
      <path fill="#159583" d="M6 7h2v2H6zm0 3h2v2H6zm0 3h2v2H6z"/>
    </template>
    <template v-else-if="name==='kanban'">
      <path fill="#49283b" d="M1 2h18v14h-3v2h-2v-2H6v2H4v-2H1z"/>
      <path fill="#ffc672" d="M2 3h16v12H2z"/>
      <path fill="#ae5a3b" d="M3 4h14v10H3z"/>
      <path fill="#fff9df" d="M4 5h3v5H4zM9 9h3v4H9z"/>
      <path fill="#75d4d4" d="M12 5h4v3h-4z"/>
      <path fill="#fd9484" d="M4 11h4v2H4zM8 5h3v3H8z"/>
    </template>
    <template v-else-if="name==='dashboard'">
      <path fill="#49283b" d="M1 16h1V9h5V6h5V2h6v14h1v2H1z"/>
      <path fill="#70cdb5" d="M3 10h3v6H3z"/>
      <path fill="#ff9d80" d="M8 7h3v9H8z"/>
      <path fill="#ffcd43" d="M13 3h4v13h-4z"/>
      <path fill="#fff9c6" d="M3 10h3v1H3zm5-3h3v1H8zm5-4h4v2h-4z"/>
    </template>
    <template v-else-if="name==='notes'">
      <path fill="#49283b" d="M3 2h13v12h1v4H3v-1H2V3h1z"/>
      <path fill="#5da9bf" d="M3 4h1V3h11v10H4v1H3z"/>
      <path fill="#a9ebe6" d="M5 3h1v10H5zM7 5h6v4H7z"/>
      <path fill="#fff7da" d="M4 14h11v3H4zM8 6h4v2H8z"/>
      <path fill="#ef6358" d="M11 15h2v4h-2z"/>
    </template>
    <template v-else-if="name==='expenses'">
      <path fill="#49283b" d="M6 2h8v1h2v2h2v2h1v7h-2v2h-2v2H5v-2H3v-2H1V7h1V5h2V3h2z"/>
      <path fill="#e98c32" d="M6 3h8v1h2v2h1v2h1v5h-2v2h-2v2H6v-2H4v-2H2V8h1V6h1V4h2z"/>
      <path fill="#ffdd58" d="M6 3h8v2h2v7h-2v2H6v-2H4V5h2z"/>
      <path fill="#fff8c9" d="M6 4h6v1H6v2H5V5h1z"/>
      <path fill="#ad5527" d="M9 6h2v2h2v2h-2v2H9v-2H7V8h2z"/>
    </template>
    <template v-else-if="name==='chores'">
      <path fill="#49283b" d="M2 4h3V2h2v2h6V2h2v2h3v14H2z"/>
      <path fill="#ff8671" d="M3 5h14v3H3z"/>
      <path fill="#fff9dc" d="M3 8h14v9H3z"/>
      <path fill="#258579" d="M5 11h2v1h1v1h1v-1h1v-1h1v-1h1V9h3v1h-1v1h-1v1h-1v1h-1v1h-1v1H8v-1H7v-1H6v-1H5z"/>
    </template>
    <template v-else-if="name==='items'">
      <path fill="#49283b" d="M1 5h2V3h14v2h2v5h-1v7H2v-7H1z"/>
      <path fill="#e58a45" d="M3 6h1V4h12v2h1v2H3zM3 10h14v6H3z"/>
      <path fill="#fff09e" d="M4 4h12v1H4zM4 6h2v2H4zm10 0h2v2h-2zM4 10h2v6H4zm10 0h2v6h-2z"/>
      <path fill="#763133" d="M8 8h4v5H8zM6 14h8v1H6z"/>
      <path fill="#ffdf46" d="M9 9h2v3H9z"/>
    </template>
    <template v-else>
      <path fill="#49283b" d="M8 1h4v3h2V3h2v1h1v2h-1v2h3v4h-3v2h1v2h-1v1h-2v-1h-2v3H8v-3H6v1H4v-1H3v-2h1v-2H1V8h3V6H3V4h1V3h2v1h2z"/>
      <path fill="#83b3cc" d="M9 2h2v3h3v1h1v3h3v2h-3v3h-1v1h-3v3H9v-3H6v-1H5v-3H2V9h3V6h1V5h3z"/>
      <path fill="#d2f2fe" d="M6 6h8v1H7v2H6z"/>
      <path fill="#49283b" d="M8 7h4v1h1v4h-1v1H8v-1H7V8h1z"/>
      <path fill="#ffe8a7" d="M9 8h2v1h1v2h-1v1H9v-1H8V9h1z"/>
    </template>
  </svg>
</template>
<script setup>
defineProps({name:String})
</script>
<style scoped>
.town-glyph { width:24px; height:24px; flex:none }
</style>
