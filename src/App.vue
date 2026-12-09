<template>
  <div id="app" class="min-h-screen christmas-party">
    <header class="christmas-banner">
      <span aria-hidden="true">✦ 🎄 ✦</span>
      <h1>聖誕 Party 2026</h1>
      <p>CHRISTMAS LUCKY DRAW · 2026</p>
    </header>
    <!-- Global Header with Session Selector -->
    <div class="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <SessionSelector />
      </div>
    </div>
    
    <router-view />
  </div>
</template>

<script setup lang="ts">
import SessionSelector from '@/components/SessionSelector.vue'
</script>

<style scoped>
#app {
  min-height: 100vh;
}
 .christmas-party {
  background: linear-gradient(150deg, #f0f7f2, #fffaf0 55%, #fdf1f1);
}
.christmas-banner {
  background: linear-gradient(110deg, #123e30, #175c40 55%, #8d2335);
  color: #fff9e8;
  text-align: center;
  padding: 12px 16px;
  border-bottom: 3px solid #d8b66a;
}
.christmas-banner h1 {
  font-size: clamp(1.5rem, 4vw, 2.25rem);
  font-weight: 800;
  line-height: 1.2;
}
.christmas-banner p {
  font-size: .7rem;
  letter-spacing: .18em;
  color: #f5d994;
}
</style>