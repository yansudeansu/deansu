import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import {
  isIndexableDeployment,
  resolveDeploymentEnvironment,
} from './src/config/deployment-environment.ts'

export default defineConfig(({ command, isPreview }) => {
  const deploymentEnvironment = resolveDeploymentEnvironment({
    vercelEnvironment: process.env.VERCEL_ENV,
    gitBranch: process.env.VERCEL_GIT_COMMIT_REF,
    isDevServer: command === 'serve' && !isPreview,
  })

  return {
    plugins: [
      vue(),
      {
        name: 'deansu-deployment-environment',
        transformIndexHtml() {
          return isIndexableDeployment(deploymentEnvironment)
            ? []
            : [
                {
                  tag: 'meta',
                  attrs: {
                    name: 'robots',
                    content: 'noindex, nofollow',
                  },
                  injectTo: 'head',
                },
              ]
        },
      },
    ],
    define: {
      __DEANSU_DEPLOYMENT_ENVIRONMENT__: JSON.stringify(deploymentEnvironment),
    },
    build: {
      license: {
        fileName: 'bundled-licenses.json',
      },
    },
  }
})
