<script setup lang="ts">
// Raiz do Guardei: logado vê a Visão geral; deslogado, a landing.
import { useAppStore } from '../stores/app'
import LandingView from './LandingView.vue'
import OverviewView from './OverviewView.vue'

const store = useAppStore()
</script>

<template>
  <OverviewView v-if="store.user" />
  <LandingView v-else />
</template>
