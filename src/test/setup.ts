import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { useExecutionSaveStore } from '@/stores/executionSaveStore'

// globals를 켜지 않았으므로 Testing Library의 자동 정리가 동작하지 않는다
afterEach(() => {
  cleanup()
  // 전역 UI 상태는 테스트 사이에 남는다 — 앞 테스트의 저장 시각이 다음 테스트의 버튼을 감추지 않게 비운다
  useExecutionSaveStore.setState({ savedAt: {} })
})
