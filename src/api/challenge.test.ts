import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './client'
import {
  createChallenge,
  getChallengeDetail,
  getChallengeRanking,
  getMyChallenges,
  getPublicChallenges,
  leaveChallenge,
  myChallengeQuery,
  updateChallenge,
  normalizeChallengePage,
  normalizeChallengeRanking,
  normalizeChallengeSummary,
} from './challenge'

vi.mock('./client', () => ({ apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))

const mockedGet = vi.mocked(apiClient.get)

const RAW = {
  challengeId: 1,
  title: '아침 러닝 21일',
  categoryCode: 'EXERCISE',
  status: 'WAITING' as const,
  startedAt: '2026-12-01',
  endedAt: '2026-12-21',
  currentMembers: 3,
  maxMembers: 10,
  routineTitle: '러닝 30분',
  scheduleType: 'DAILY' as const,
}

const page = (content: unknown[]) => ({
  data: {
    success: true,
    message: '',
    data: { content, page: 0, size: 12, totalElements: content.length, totalPages: 1 },
  },
})

describe('normalizeChallengeSummary', () => {
  it('빠진 필드를 화면 기본값으로 채운다 — 설명은 빈 문자열, 나머지는 null', () => {
    expect(normalizeChallengeSummary(RAW)).toEqual({
      ...RAW,
      description: '',
      imageUrl: null,
      daysOfWeek: null,
      targetCount: null,
      myRole: null,
    })
  })

  it('빈 문자열 이미지는 "없음"이다 — 깨진 <img>를 그리지 않는다', () => {
    expect(normalizeChallengeSummary({ ...RAW, imageUrl: '' }).imageUrl).toBeNull()
  })

  it('있는 값은 그대로 둔다', () => {
    const full = {
      ...RAW,
      description: '같이 달려요',
      imageUrl: 'https://cdn/x.png',
      scheduleType: 'SPECIFIC_DAYS' as const,
      daysOfWeek: ['MON' as const, 'WED' as const],
      targetCount: null,
      myRole: 'LEADER' as const,
    }
    expect(normalizeChallengeSummary(full)).toEqual(full)
  })
})

describe('normalizeChallengePage', () => {
  it('content가 null이면 빈 배열', () => {
    expect(
      normalizeChallengePage({ content: null, page: 0, size: 12, totalElements: 0, totalPages: 0 })
        .content
    ).toEqual([])
  })
})

describe('normalizeChallengeRanking', () => {
  it('isMe가 "me"로 나와도 받는다 · myRanking null을 지킨다', () => {
    expect(
      normalizeChallengeRanking({
        rankings: [{ rank: 1, userId: 7, acceptedCount: 3, me: true }],
        myRanking: null,
        totalMembers: 4,
      })
    ).toEqual({
      rankings: [{ rank: 1, userId: 7, acceptedCount: 3, isMe: true }],
      myRanking: null,
      totalMembers: 4,
    })
  })
})

describe('myChallengeQuery — 진행 중 · 종료 필터 (선택지 4-A)', () => {
  it('진행 중은 END_IMMINENT 정렬 — 서버가 ENDED를 뺀다. status는 보내지 않는다', () => {
    expect(myChallengeQuery('ongoing')).toEqual({ sort: 'END_IMMINENT' })
  })

  it('종료는 status=ENDED만 — END_IMMINENT와 함께 보내면 빈 결과다', () => {
    expect(myChallengeQuery('ended')).toEqual({ status: 'ENDED' })
  })
})

describe('요청', () => {
  beforeEach(() => mockedGet.mockReset())

  it('내 챌린지 — 필터 쿼리와 페이지를 함께 보낸다', async () => {
    mockedGet.mockResolvedValue(page([RAW]))
    const result = await getMyChallenges('ongoing', { page: 2, size: 12 })

    expect(mockedGet).toHaveBeenCalledWith('/challenges/me', {
      params: { sort: 'END_IMMINENT', page: 2, size: 12 },
    })
    expect(result.content[0].myRole).toBeNull()
  })

  it('둘러보기 — 검색 · 카테고리 · 정렬을 보내지 않는다(UI가 v2)', async () => {
    mockedGet.mockResolvedValue(page([]))
    await getPublicChallenges({ page: 0, size: 12 })

    expect(mockedGet).toHaveBeenCalledWith('/challenges', { params: { page: 0, size: 12 } })
  })

  it('랭킹 — limit을 쿼리로', async () => {
    mockedGet.mockResolvedValue({
      data: {
        success: true,
        message: '',
        data: { rankings: [], myRanking: null, totalMembers: 0 },
      },
    })
    await getChallengeRanking(5, 1)

    expect(mockedGet).toHaveBeenCalledWith('/challenges/5/ranking', { params: { limit: 1 } })
  })
})

describe('상세 · 탈퇴', () => {
  const mockedPost = vi.mocked(apiClient.post)
  beforeEach(() => {
    mockedGet.mockReset()
    mockedPost.mockReset()
  })

  it('상세 — 방장 id를 더하고 나머지는 목록 정규화와 같다', async () => {
    mockedGet.mockResolvedValue({
      data: { success: true, message: '', data: { ...RAW, creatorUserId: 7, isPublic: true } },
    })
    const detail = await getChallengeDetail(1)

    expect(mockedGet).toHaveBeenCalledWith('/challenges/1')
    expect(detail.creatorUserId).toBe(7)
    expect(detail.description).toBe('')
    expect(detail).not.toHaveProperty('isPublic')
  })

  it('탈퇴 — 본문 없이 보내고, 성공 응답의 data가 null이어도 성공이다', async () => {
    mockedPost.mockResolvedValue({ data: { success: true, message: 'ok', data: null } })
    await expect(leaveChallenge(3)).resolves.toBeUndefined()
    expect(mockedPost).toHaveBeenCalledWith('/challenges/3/members/me/leave')
  })

  it('탈퇴 — success가 false면 실패', async () => {
    mockedPost.mockResolvedValue({ data: { success: false, message: '안 돼요' } })
    await expect(leaveChallenge(3)).rejects.toThrow('안 돼요')
  })
})

describe('만들기', () => {
  const mockedPost = vi.mocked(apiClient.post)
  beforeEach(() => mockedPost.mockReset())

  it('본문을 그대로 보내고 응답을 상세 모양으로 정규화한다', async () => {
    mockedPost.mockResolvedValue({
      data: {
        success: true,
        message: '',
        data: { ...RAW, challengeId: 9, myRole: 'LEADER', currentMembers: 1, creatorUserId: 3 },
      },
    })
    const body = {
      title: '아침 러닝 21일',
      description: null,
      isPublic: true as const,
      maxMembers: 10,
      categoryCode: 'EXERCISE',
      startedAt: '2026-12-01',
      endedAt: '2026-12-21',
      routineTitle: '러닝 30분',
      scheduleType: 'DAILY' as const,
      daysOfWeek: null,
      targetCount: null,
    }
    const created = await createChallenge(body)

    expect(mockedPost).toHaveBeenCalledWith('/challenges', body)
    expect(created).toMatchObject({ challengeId: 9, myRole: 'LEADER', creatorUserId: 3 })
  })
})

describe('방장 수정', () => {
  it('PATCH로 바뀐 필드만 보내고 응답을 상세로 정규화한다', async () => {
    const mockedPatch = vi.mocked(apiClient.patch)
    mockedPatch.mockResolvedValue({
      data: { success: true, message: '', data: { ...RAW, maxMembers: 12, creatorUserId: 1 } },
    })
    const updated = await updateChallenge(1, { maxMembers: 12 })

    expect(mockedPatch).toHaveBeenCalledWith('/challenges/1', { maxMembers: 12 })
    expect(updated.maxMembers).toBe(12)
  })
})
