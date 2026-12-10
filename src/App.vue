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
        <p v-if="sessionsStore.storageError" role="alert" class="mt-2 rounded bg-red-50 p-2 text-red-800">
          {{ sessionsStore.storageError }}
        </p>
        <p v-else-if="sessionsStore.activeSessionIssue" role="alert" class="mt-2 rounded bg-amber-50 p-2 text-amber-900">
          {{ sessionsStore.activeSessionIssue }} 此場次已停用抽獎與名單編輯。請先匯出備份並核對原始資料，再決定是否重設抽獎結果。
        </p>
      </div>
    </div>
    
    <router-view />
  </div>
</template>

<script setup lang="ts">
import SessionSelector from '@/components/SessionSelector.vue'
import { useSessionsStore } from '@/stores/sessions'

const sessionsStore = useSessionsStore()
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

<style>
/* Christmas Party 2026 — presentation only */
#app.christmas-party { --party-green:#124b36; --party-red:#a52338; --party-gold:#d5b36b; }
#app .christmas-bg {
  background-color:#f5f3e9;
  background-image:radial-gradient(circle at 12px 12px,rgba(177,143,70,.19) 1.4px,transparent 1.8px),linear-gradient(145deg,#e6f1e9,#fffaf0 58%,#f7e6e7);
  background-size:32px 32px,100% 100%;
}
#app .christmas-header {background:linear-gradient(110deg,#103c2e,#176044);border-bottom:2px solid #d5b36b;}
#app .card {border:1px solid #d9cba9;border-radius:16px;box-shadow:0 5px 18px rgba(18,75,54,.09);}
#app .btn-primary {background:#124b36;color:white;border:1px solid #124b36;border-radius:10px;}
#app .btn-primary:hover:not(:disabled) {background:#0d3828;}
#app .btn-danger {background:#a52338;color:white;}
#app .btn-secondary {border:1px solid #b9a77e;border-radius:10px;}
#app button:focus-visible,#app a:focus-visible,#app select:focus-visible {outline:3px solid #b48a36;outline-offset:3px;}
#app .party-draw header {border-bottom:2px solid #d5b36b;}
#app .party-prize {background:#fffdf6;border-color:#d9cba9;min-width:0;}
#app .party-prize:first-child {background:#fdf0d4;border-color:#b48a36;}
#app .party-prize .party-prize-rank {background:#124b36;}
#app .party-prize:first-child .party-prize-rank {background:#a52338;}
#app .party-prize .party-prize-count {color:#124b36;font-size:1.5rem;}
#app .party-start {background:linear-gradient(115deg,#a52338,#861a2b);border:2px solid #d5b36b;min-height:58px;font-size:clamp(1.15rem,2.5vw,1.65rem);font-weight:800;padding:12px 24px;box-shadow:0 4px 12px #86233526;}
#app .party-start:hover:not(:disabled) {background:#861a2b;}
#app .party-winners {background:linear-gradient(145deg,#fffdf5,#f7e7bc);border:2px solid #b48a36;}
#app .party-winners h3 {color:#124b36;}
#app .party-winners .participant-card h3 {font-size:clamp(1.45rem,3vw,2.5rem);line-height:1.2;white-space:normal;overflow-wrap:anywhere;text-overflow:clip;}
#app .party-winners .participant-card {padding:1.3rem .8rem;}
#app .party-winners .party-award {background:#124b36;color:#fff9e8;border:1px solid #d5b36b;border-radius:10px;padding:10px;font-size:1.1rem;overflow-wrap:anywhere;}
#app .party-winners .party-award * {color:inherit;font-size:inherit;}
#app .party-draw .party-controls {border:2px solid #d5b36b;}
#app .party-draw .party-control-buttons {flex-wrap:wrap;justify-content:center;}
#app .party-draw .party-progress {background:#a52338;}
#app .participant-card.winner {animation:partyCelebrate .65s ease-out 1 !important;background:#fff5d9 !important;border-color:#b48a36 !important;transform:none !important;filter:none !important;}
#app .participant-card.drawing-selected {animation:none !important;background:#fbe2b1 !important;border-color:#a52338 !important;border-width:3px !important;transform:scale(1.04) !important;filter:none !important;box-shadow:0 0 0 4px #d5b36b,0 6px 20px #124b3633 !important;}
#app .participant-card.drawing-selected::before,#app .participant-card.drawing-selected::after {display:none;}
@keyframes partyCelebrate {from {opacity:.65;transform:scale(.97)} to {opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){#app .participant-card,#app .participant-card * {animation:none !important;transition:none !important;}}
@media(max-width:640px){#app .christmas-header nav {flex-wrap:wrap;gap:4px;margin:0;}#app .christmas-header nav a {margin:0;padding:6px 8px;}#app .christmas-header .flex.justify-between {flex-wrap:wrap;gap:8px;}#app .party-winners {padding:16px;}#app .party-winners .flex.justify-center {flex-wrap:wrap;}}
</style>
