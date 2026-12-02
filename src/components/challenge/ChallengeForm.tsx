import { useId, useState } from 'react'
import { Controller, FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { getApiErrorPayload } from '@/components/auth/authFormErrors'
import CategoryPicker from '@/components/common/CategoryPicker'
import CharCounter from '@/components/common/CharCounter'
import Tooltip from '@/components/common/Tooltip'
import { FieldError, ScheduleFields } from '@/components/routine/DefinitionFields'
import formStyles from '@/components/routine/RoutineForm.module.css'
import shared from '@/components/routine/routine.module.css'
import { useCreateChallenge } from '@/hooks/useChallenges'
import { cn } from '@/utils/cn'
import { preventComposingSubmit } from '@/utils/ime'
import { addDays, isCompleteDate, serverToday } from '@/utils/routine'
import {
  DESCRIPTION_MAX,
  MEMBERS_MAX,
  MEMBERS_MIN,
  PERIOD_MAX_DAYS,
  TITLE_MAX,
  challengeFormDefaults,
  challengeFormSchema,
  earliestStart,
  toCreateChallengeRequest,
  type ChallengeFormValues,
} from './challengeFormSchema'
import styles from './challenge.module.css'

const MEMBERS_TOOLTIP =
  '이 서비스가 소규모 그룹을 전제로 만들어졌어요. 그보다 많아지면 랭킹에서 서로가 안 보이고, 채팅은 읽기 전에 흘러가 버립니다.'

const PREFERRED_TIME_TOOLTIP = '방장이 새벽 5시로 정해 버리면 모두가 새벽 5시에 알림을 받아요.'

/** 요일 지정을 고른 순간의 경고 — 주기 유형을 구독하는 건 이 조각뿐이다 */
const FixedDaysWarning = () => {
  const { control } = useFormContext<ChallengeFormValues>()
  const scheduleType = useWatch({ control, name: 'scheduleType' })
  if (scheduleType !== 'SPECIFIC_DAYS') return null

  return (
    <p className={formStyles.warning} role="status">
      ⚠️ <b>고른 요일이 멤버 전원에게 고정돼요.</b> 월·수·금으로 정하면 참여자는 그 세 요일에만
      인증할 수 있고, 다른 날 한 것은 기록되지 않아요.{' '}
      <b>참가자들의 생활 패턴을 생각해서 정해 주세요.</b>
    </p>
  )
}

/** 종료일 — 시작일을 구독해 min · max만 바꾼다. 값은 덮지 않는다(비제어, AGENTS §6-1) */
const EndDateInput = ({ id }: { id: string }) => {
  const { control, register } = useFormContext<ChallengeFormValues>()
  const startedAt = useWatch({ control, name: 'startedAt' })
  const hasStart = isCompleteDate(startedAt)

  return (
    <input
      id={id}
      type="date"
      className={formStyles.input}
      min={hasStart ? startedAt : undefined}
      max={hasStart ? addDays(startedAt, PERIOD_MAX_DAYS - 1) : undefined}
      {...register('endedAt')}
    />
  )
}

const DEFAULT_ERROR = '챌린지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'

/**
 * 챌린지 만들기 폼 (screens.md §9).
 * 공개/비공개 토글 · 선호 시각 입력 · 대표 이미지(#57)는 두지 않는다.
 * 이 컴포넌트는 값을 구독하지 않는다 — 값을 보는 조각(글자 수 · 요일 경고 · 종료일 범위)이 각자 구독한다 (AGENTS §6-1)
 */
const ChallengeForm = () => {
  const navigate = useNavigate()
  const titleId = useId()
  const descriptionId = useId()
  const categoryLabelId = useId()
  const routineTitleId = useId()
  const membersId = useId()
  const startedAtId = useId()
  const endedAtId = useId()
  const { mutateAsync: create } = useCreateChallenge()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const methods = useForm<ChallengeFormValues>({
    resolver: zodResolver(challengeFormSchema),
    defaultValues: challengeFormDefaults(),
  })
  const {
    control,
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = methods

  const onSubmit = async (values: ChallengeFormValues) => {
    setSubmitError(null)
    try {
      const created = await create(toCreateChallengeRequest(values))
      // 만든 챌린지의 상세로 — 뒤로가기로 다 쓴 폼에 돌아오지 않게 기록을 바꾼다 (P3-3)
      navigate(`/challenges/${created.challengeId}`, { replace: true })
    } catch (error) {
      // 서버 검증 문구는 한국어로 온다 — 화면 검증과 어긋난 경우에도 이유가 보인다
      setSubmitError(getApiErrorPayload(error)?.message || DEFAULT_ERROR)
    }
  }

  return (
    <FormProvider {...methods}>
      <form
        className={formStyles.fields}
        onSubmit={handleSubmit(onSubmit)}
        onKeyDown={preventComposingSubmit}
        noValidate
      >
        <div className={formStyles.field}>
          <div className={formStyles.fieldHeader}>
            <label htmlFor={titleId} className={formStyles.label}>
              챌린지 이름
            </label>
            <CharCounter
              control={control}
              name="title"
              max={TITLE_MAX}
              className={formStyles.counter}
            />
          </div>
          <input
            id={titleId}
            className={cn(formStyles.input, formStyles.titleInput)}
            maxLength={TITLE_MAX}
            autoComplete="off"
            {...register('title')}
          />
          <FieldError name="title" />
        </div>

        <div className={formStyles.field}>
          <div className={formStyles.fieldHeader}>
            <label htmlFor={descriptionId} className={formStyles.label}>
              설명 <span className={formStyles.optional}>(선택)</span>
            </label>
            <CharCounter
              control={control}
              name="description"
              max={DESCRIPTION_MAX}
              className={formStyles.counter}
            />
          </div>
          <textarea
            id={descriptionId}
            className={cn(formStyles.input, styles.textarea)}
            maxLength={DESCRIPTION_MAX}
            {...register('description')}
          />
          <FieldError name="description" />
        </div>

        <div className={formStyles.field}>
          <span id={categoryLabelId} className={formStyles.label}>
            카테고리
          </span>
          <Controller
            control={control}
            name="categoryCode"
            render={({ field }) => (
              <CategoryPicker
                value={field.value}
                onChange={field.onChange}
                labelledBy={categoryLabelId}
              />
            )}
          />
          {/* 고르는 시점에 알린다 — 만든 뒤에 바꾸려다 알게 되면 늦다 */}
          <p className={formStyles.hint}>카테고리는 만든 뒤에 바꿀 수 없어요.</p>
          <FieldError name="categoryCode" />
        </div>

        <section className={styles.formSection} aria-labelledby={`${routineTitleId}-section`}>
          <h2 id={`${routineTitleId}-section`} className={styles.formSectionTitle}>
            이 챌린지의 루틴
          </h2>
          <div className={formStyles.field}>
            <div className={formStyles.fieldHeader}>
              <label htmlFor={routineTitleId} className={formStyles.label}>
                루틴 이름
              </label>
              <CharCounter
                control={control}
                name="routineTitle"
                max={TITLE_MAX}
                className={formStyles.counter}
              />
            </div>
            <input
              id={routineTitleId}
              className={formStyles.input}
              maxLength={TITLE_MAX}
              autoComplete="off"
              {...register('routineTitle')}
            />
            <FieldError name="routineTitle" />
          </div>
          {/* 목표 횟수 입력은 루틴 만들기(#19)와 같은 조각이다 — 주 N회 칩 1~6, 월 N회 1~28 */}
          <ScheduleFields />
          <FixedDaysWarning />
          <p className={cn(formStyles.hint, styles.inlineHint)}>
            알림 시각은 참여한 멤버가 각자 정해요.
            <Tooltip content={PREFERRED_TIME_TOOLTIP} label="방장이 알림 시각을 정하지 않는 이유" />
          </p>
        </section>

        <div className={formStyles.field}>
          <span className={formStyles.label}>
            <label htmlFor={membersId}>최대 인원</label>
            <Tooltip content={MEMBERS_TOOLTIP} label="인원 상한 이유" />
          </span>
          <div className={formStyles.countRow}>
            <input
              id={membersId}
              type="number"
              inputMode="numeric"
              min={MEMBERS_MIN}
              max={MEMBERS_MAX}
              className={cn(formStyles.input, formStyles.countInput)}
              {...register('maxMembers')}
            />
            <span>명</span>
          </div>
          {/* 상한의 이유는 툴팁으로 내리고, 이 자리에는 지금 지켜야 하는 규칙을 쓴다 (screens §9) */}
          <p className={formStyles.hint}>
            <b>
              {MEMBERS_MIN}~{MEMBERS_MAX}명
            </b>
            까지 정할 수 있어요. 시작한 뒤에는 <b>늘리는 것만</b> 됩니다.
          </p>
          <FieldError name="maxMembers" />
        </div>

        <div className={formStyles.field}>
          <span className={formStyles.label}>기간</span>
          <div className={formStyles.dateRow}>
            <div className={formStyles.field}>
              <label htmlFor={startedAtId} className={formStyles.label}>
                시작일
              </label>
              {/* 날짜 입력은 비제어로 둔다 — 직접 타이핑하는 값을 매 키 덮으면 글자마다 리셋된다 (§6-1) */}
              <input
                id={startedAtId}
                type="date"
                className={formStyles.input}
                min={earliestStart(serverToday())}
                {...register('startedAt')}
              />
              <FieldError name="startedAt" />
            </div>
            <div className={formStyles.field}>
              <label htmlFor={endedAtId} className={formStyles.label}>
                종료일
              </label>
              <EndDateInput id={endedAtId} />
              <FieldError name="endedAt" />
            </div>
          </div>
          <p className={formStyles.hint}>
            시작일은 내일부터, 기간은 최대 {PERIOD_MAX_DAYS}일까지 정할 수 있어요.
          </p>
        </div>

        {submitError && (
          <p className={formStyles.error} role="alert">
            {submitError}
          </p>
        )}

        <div>
          <button
            type="submit"
            className={cn(shared.btn, shared.btnPrimary, formStyles.submit)}
            disabled={isSubmitting}
          >
            {isSubmitting ? '만드는 중...' : '챌린지 만들기'}
          </button>
        </div>
      </form>
    </FormProvider>
  )
}

export default ChallengeForm
