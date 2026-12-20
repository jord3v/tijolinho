<script setup lang="ts">
withDefaults(defineProps<{ size?: number; animated?: boolean }>(), {
  size: 120,
  animated: true
})
</script>

<template>
  <div
    class="piggy"
    :class="{ 'piggy-animated': animated }"
    :style="{ width: `${size}px`, height: `${Math.round(size * 0.86)}px` }"
    aria-hidden="true"
  >
    <span class="piggy-coin piggy-coin-1">R$</span>
    <span class="piggy-coin piggy-coin-2">R$</span>
    <span class="piggy-coin piggy-coin-3">R$</span>
    <svg viewBox="0 0 160 128" role="presentation" focusable="false">
      <!-- rabinho -->
      <path
        d="M18 62c-8-2-12-10-7-16 4-5 12-3 13 3"
        fill="none"
        stroke="#1d4ed8"
        stroke-width="5"
        stroke-linecap="round"
      />
      <!-- corpo -->
      <ellipse cx="82" cy="74" rx="58" ry="42" fill="#dbeafe" stroke="#1d4ed8" stroke-width="4" />
      <!-- orelha -->
      <path d="M52 40 44 22l20 8z" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="4" stroke-linejoin="round" />
      <!-- focinho -->
      <ellipse cx="136" cy="78" rx="16" ry="13" fill="#eff6ff" stroke="#1d4ed8" stroke-width="4" />
      <circle cx="132" cy="78" r="2.6" fill="#1d4ed8" />
      <circle cx="141" cy="78" r="2.6" fill="#1d4ed8" />
      <!-- olho -->
      <circle cx="112" cy="62" r="4.5" fill="#1e3a8a" />
      <!-- bochecha -->
      <circle cx="118" cy="80" r="7" fill="#93c5fd" opacity="0.55" />
      <!-- fenda -->
      <rect x="66" y="30" width="34" height="7" rx="3.5" fill="#1e3a8a" />
      <!-- perninhas -->
      <rect x="48" y="108" width="12" height="14" rx="4" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="3.5" />
      <rect x="102" y="108" width="12" height="14" rx="4" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="3.5" />
      <!-- moeda no corpo -->
      <circle cx="78" cy="78" r="15" fill="#fbbf24" stroke="#d97706" stroke-width="3" />
      <text x="78" y="83" text-anchor="middle" font-size="13" font-weight="700" fill="#92400e">R$</text>
    </svg>
  </div>
</template>
