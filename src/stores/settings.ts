import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { DrawSettings } from '@/types'

function defaults(): DrawSettings {
  return {
    animationDuration: 3000,
    showParticipantInfo: true,
    enableSounds: true,
    theme: 'light',
    cardStyle: 'default'
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<DrawSettings>(defaults())

  const updateSetting = <K extends keyof DrawSettings>(key: K, value: DrawSettings[K]) => {
    settings.value[key] = value
  }

  const resetSettings = () => { settings.value = defaults() }
  return { settings, updateSetting, resetSettings }
})
