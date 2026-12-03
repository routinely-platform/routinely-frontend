import { z } from 'zod'
import type { CreateChallengeRequest } from '@/api/challenge'
import {
  checkSchedule,
  definitionDefaults,
  definitionShape,
  toDefinitionRequest,
} from '@/components/routine/routineFormSchema'
import { addDays, daysBetween, isCompleteDate, serverToday } from '@/utils/routine'

// 서버 CreateChallengeRequest · ChallengePolicy와 같은 범위 — 다르면 통과한 폼이 400을 맞는다
export const TITLE_MAX = 100
export const DESCRIPTION_MAX = 500
export const MEMBERS_MIN = 2
export const MEMBERS_MAX = 20
/** 시작일 · 종료일을 모두 포함해 센다 — 서버 `ended - started + 1 <= 100` */
export const PERIOD_MAX_DAYS = 100

/**
 * 가장 이른 시작일 — 내일 (#15 P3-2).
 * 서버는 오늘도 받지만 상태 전이가 0시 스케줄러뿐이라, 오늘 시작이면 첫날을 인증할 수 없는데 기간(분모)에는 들어간다
 */
export const earliestStart = (today: string) => addDays(today, 1)

export const challengeFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '챌린지 이름을 입력해 주세요.')
      .max(TITLE_MAX, `챌린지 이름은 ${TITLE_MAX}자까지 입력할 수 있어요.`),
    description: z
      .string()
      .max(DESCRIPTION_MAX, `설명은 ${DESCRIPTION_MAX}자까지 입력할 수 있어요.`),
    categoryCode: definitionShape.categoryCode,
    routineTitle: definitionShape.title,
    scheduleType: definitionShape.scheduleType,
    daysOfWeek: definitionShape.daysOfWeek,
    weeklyCount: definitionShape.weeklyCount,
    monthlyCount: definitionShape.monthlyCount,
    // 숫자 입력 — 지우면 빈 문자열이라 문자열로 받고 아래에서 범위를 본다
    maxMembers: z.string(),
    startedAt: z.string(),
    endedAt: z.string(),
  })
  .superRefine((values, ctx) => {
    checkSchedule(values, ctx)

    const members = Number(values.maxMembers)
    if (!/^\d+$/.test(values.maxMembers) || members < MEMBERS_MIN || members > MEMBERS_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxMembers'],
        message: `최대 인원은 ${MEMBERS_MIN}~${MEMBERS_MAX}명 사이로 입력해 주세요.`,
      })
    }

    // 두 날짜는 따로 본다 — 둘 다 비었으면 첫 제출에서 둘 다 알린다(PR ③ 리뷰 4). 범위는 둘 다 있을 때만
    const hasStart = isCompleteDate(values.startedAt)
    const hasEnd = isCompleteDate(values.endedAt)
    if (!hasStart) {
      ctx.addIssue({ code: 'custom', path: ['startedAt'], message: '시작일을 선택해 주세요.' })
    } else if (values.startedAt < earliestStart(serverToday())) {
      // 오늘은 제출하는 순간에 다시 잰다 — 폼을 열어 둔 채 자정을 넘겨도 서버와 같은 기준이다
      ctx.addIssue({
        code: 'custom',
        path: ['startedAt'],
        message: '시작일은 내일부터 정할 수 있어요.',
      })
    }
    if (!hasEnd) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: '종료일을 선택해 주세요.' })
    } else if (hasStart && values.endedAt < values.startedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: '종료일은 시작일과 같거나 그 이후여야 해요.',
      })
    } else if (hasStart && daysBetween(values.startedAt, values.endedAt) + 1 > PERIOD_MAX_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: `기간은 최대 ${PERIOD_MAX_DAYS}일까지 정할 수 있어요.`,
      })
    }
  })

export type ChallengeFormValues = z.infer<typeof challengeFormSchema>

/** 빈 폼 — 인원 · 날짜는 비워 두고 사용자가 정한다. 주기는 루틴 폼과 같은 기본값(매일 · 주 3회 · 월 10회) */
export function challengeFormDefaults(): ChallengeFormValues {
  const { scheduleType, daysOfWeek, weeklyCount, monthlyCount } = definitionDefaults()
  return {
    title: '',
    description: '',
    categoryCode: '',
    routineTitle: '',
    scheduleType,
    daysOfWeek,
    weeklyCount,
    monthlyCount,
    maxMembers: '',
    startedAt: '',
    endedAt: '',
  }
}

/** 폼 값 → 생성 요청. 공개만 만든다(비공개는 서버가 400 — 토글을 두지 않는다). 고른 주기에 딸린 값만 싣는다 */
export function toCreateChallengeRequest(values: ChallengeFormValues): CreateChallengeRequest {
  const schedule = toDefinitionRequest({ ...values, title: values.routineTitle })
  const description = values.description.trim()
  return {
    title: values.title.trim(),
    description: description === '' ? null : description,
    isPublic: true,
    maxMembers: Number(values.maxMembers),
    categoryCode: values.categoryCode,
    startedAt: values.startedAt,
    endedAt: values.endedAt,
    routineTitle: schedule.title,
    scheduleType: schedule.scheduleType,
    daysOfWeek: schedule.daysOfWeek,
    targetCount: schedule.targetCount,
  }
}
