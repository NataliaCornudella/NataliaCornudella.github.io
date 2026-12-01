import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'xwugtj19',
    dataset: 'production'
  },
  studioHost: 'nataliacornudella',
  deployment: {
    appId: 'nzfrd1gw5rws0s4dazj2uvxj',
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
})
