<script setup>
import { RouterLink } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
</script>

<template>
  <div class="card mx-auto mt-10 max-w-lg">
    <EmptyState icon="search" title="Page not found" text="That address doesn't match anything here.">
      <RouterLink to="/" class="btn btn-primary">Back to overview</RouterLink>
    </EmptyState>
  </div>
</template>
