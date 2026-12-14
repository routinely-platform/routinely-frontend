import { useId, useState, type ReactNode } from 'react'
import { FormProvider, useForm, useFormContext, useWatch, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { getApiErrorPayload } from '@/components/auth/authFormErrors'
import CharCounter from '@/components/common/CharCounter'
import Dialog from '@/components/common/Dialog'
import Tooltip from '@/components/common/Tooltip'
import { FieldError } from '@/components/routine/DefinitionFields'
import formStyles from '@/components/routine/RoutineForm.module.css'
import shared from '@/components/routine/routine.module.css'
import { useCategoryLookup } from '@/hooks/useCategories'
import { useUpdateChallenge } from '@/hooks/useChallenges'
import { useServerToday } from '@/hooks/useServerToday'
import type { ChallengeDetail } from '@/types/challenge'
import { formatShortDate } from '@/utils/calendar'
import { cn } from '@/utils/cn'
import { preventComposingSubmit } from '@/utils/ime'
import { addDays, isCompleteDate, scheduleLabel, serverToday } from '@/utils/routine'
import {
  challengeEditDefaults,
  challengeEditSchema,
  toUpdateChallengeRequest,
  type ChallengeEditFormValues,
  type EditableMode,
} from './challengeEditSchema'
import {
  DESCRIPTION_MAX,
  MEMBERS_MAX,
  MEMBERS_MIN,
  PERIOD_MAX_DAYS,
  TITLE_MAX,
  earliestStart,
} from './challengeFormSchema'
import { serverValidationErrors } from './challengeErrors'
import styles from './challenge.module.css'

interface EditChallengeDialogProps {
  challenge: ChallengeDetail
  mode: EditableMode
  onClose: () => void
}

const MEMBERS_TOOLTIP =
  '이 서비스가 소규모 그룹을 전제로 만들어졌어요. 그보다 많아지면 랭킹에서 서로가 안 보이고, 채팅은 읽기 전에 흘러가 버립니다.'

/** 잠긴 필드 — 비활성 입력 대신 지금 값과 이유를 보인다. 눌렀다가 400을 받게 하지 않는다 */
const LockedField = ({
  label,
  value,
  reason,
}: {
  label: string
  value: ReactNode
  reason: string
}) => (
  <div className={formStyles.field}>
    <span className={formStyles.label}>{label}</span>
    <p className={formStyles.lockedValue}>{value}</p>
    <p className={formStyles.lockReason}>
      <span aria-hidden="true">🔒</span> <span>{reason}</span>
    </p>
  </div>
)

/**
 * 시작일 — 하한(내일)을 서울 자정마다 다시 그린다(만들기 폼과 같다 · PR ③ 리뷰 3). 이 조각만 다시 그린다.
 * 값은 덮지 않는다(비제어, AGENTS §6-1)
 */
const StartDateInput = ({ id }: { id: string }) => {
  const { register } = useFormContext<ChallengeEditFormValues>()
  const today = useServerToday()

  return (
    <input
      id={id}
      type="date"
      className={formStyles.input}
      min={earliestStart(today)}
      {...register('startedAt')}
    />
  )
}

/** 종료일 — 시작일을 구독해 min · max만 바꾼다. 값은 덮지 않는다(비제어, AGENTS §6-1) */
const EndDateInput = ({ id }: { id: string }) => {
  const { control, register } = useFormContext<ChallengeEditFormValues>()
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

const DEFAULT_ERROR = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'

/**
 * 서버 `UpdateChallengeRequest`의 필드 → 이 대화상자의 칸. **지금 열려 있는 칸에만** 붙인다 —
 * 잠긴 칸(멤버 2명+의 이름 · 기간 · 루틴 이름, 이미 20명인 정원)에는 입력이 없어 붙여도 보이지 않는다(그러면 버튼 위에)
 */
const formFieldOf =
  (full: boolean, membersEditable: boolean) =>
  (serverField: string): Path<ChallengeEditFormValues> | null => {
    switch (serverField) {
      case 'description':
        return 'description'
      case 'maxMembers':
        return membersEditable ? 'maxMembers' : null
      case 'title':
      case 'routineTitle':
      case 'startedAt':
      case 'endedAt':
        return full ? serverField : null
      // 기간 교차 검증(@AssertTrue)은 종료일 칸에
      case 'dateRangeValid':
      case 'periodWithinLimit':
        return full ? 'endedAt' : null
      default:
        return null
    }
  }

/**
 * 방장 수정 — 시작 전에만 연다. 방장 혼자면(`full`) 이름 · 설명 · 정원 · 기간 · 루틴 이름,
 * 멤버가 2명 이상이면(`partial`) 설명 · 정원 늘리기만. 카테고리 · 반복 주기는 언제나 잠겨 있다.
 * 이 컴포넌트는 값을 구독하지 않는다 — 글자 수 · 종료일 범위가 각자 구독한다 (AGENTS §6-1)
 */
const EditChallengeDialog = ({ challenge, mode, onClose }: EditChallengeDialogProps) => {
  const today = serverToday()
  const titleId = useId()
  const descriptionId = useId()
  const membersId = useId()
  const startedAtId = useId()
  const endedAtId = useId()
  const routineTitleId = useId()
  const category = useCategoryLookup()(challenge.categoryCode)
  const { mutateAsync, isPending } = useUpdateChallenge(challenge.challengeId)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const methods = useForm<ChallengeEditFormValues>({
    resolver: zodResolver(challengeEditSchema(challenge, mode)),
    defaultValues: challengeEditDefaults(challenge),
  })
  const { control, register } = methods
  const full = mode === 'full'
  const atMax = !full && challenge.maxMembers >= MEMBERS_MAX

  const onSubmit = async (values: ChallengeEditFormValues) => {
    setSubmitError(null)
    const body = toUpdateChallengeRequest(values, challenge, mode)
    // 바뀐 게 없으면 요청하지 않는다 — 서버는 빈 요청을 400으로 거절한다
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }
    try {
      await mutateAsync(body)
      onClose()
    } catch (error) {
      // DTO 검증 실패는 사유가 칸마다 온다 — 열린 칸에 붙이고 첫 칸으로 포커스, 나머지는 버튼 위에(PR ③ 리뷰 2와 같다)
      const validation = serverValidationErrors(error, formFieldOf(full, !atMax))
      if (validation) {
        validation.fields.forEach(([field, message], i) =>
          methods.setError(
            field as Path<ChallengeEditFormValues>,
            { message },
            { shouldFocus: i === 0 }
          )
        )
        setSubmitError(validation.others.length > 0 ? validation.others.join(' ') : null)
        return
      }
      // 그사이 누가 참여했거나 시작됐으면 업무 검증 문구가 이유를 말한다 — 상세는 훅이 다시 받는다
      setSubmitError(getApiErrorPayload(error)?.message || DEFAULT_ERROR)
    }
  }

  return (
    // FormProvider는 DOM을 그리지 않는다 — 폼 태그는 Dialog가 본문과 버튼 줄을 감싸 그린다
    <FormProvider {...methods}>
      <Dialog
        title="챌린지 수정"
        onClose={onClose}
        isPending={isPending}
        wide
        formProps={{
          onSubmit: methods.handleSubmit(onSubmit),
          onKeyDown: preventComposingSubmit,
          noValidate: true,
        }}
        error={submitError}
        actions={
          <>
            <button
              type="button"
              className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
              onClick={onClose}
              disabled={isPending}
            >
              취소
            </button>
            <button
              type="submit"
              className={cn(shared.btn, shared.btnPrimary, shared.btnSm)}
              disabled={isPending}
            >
              {isPending ? '저장 중...' : '저장'}
            </button>
          </>
        }
      >
        <div className={formStyles.fields}>
          {full ? (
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
          ) : (
            <LockedField
              label="챌린지 이름"
              value={challenge.title}
              reason="멤버가 참여한 뒤에는 이름을 바꿀 수 없어요"
            />
          )}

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

          {atMax ? (
            // 늘리기만 되는데 이미 상한이다 — 입력을 두면 바꿀 수 있는 것처럼 보인다
            <LockedField
              label="최대 인원"
              value={`${challenge.maxMembers}명`}
              reason={`이미 최대 인원(${MEMBERS_MAX}명)이라 더 늘릴 수 없어요`}
            />
          ) : (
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
                  min={full ? MEMBERS_MIN : challenge.maxMembers}
                  max={MEMBERS_MAX}
                  className={cn(formStyles.input, formStyles.countInput)}
                  {...register('maxMembers')}
                />
                <span>명</span>
              </div>
              <p className={formStyles.hint}>
                {full ? (
                  <>
                    <b>
                      {MEMBERS_MIN}~{MEMBERS_MAX}명
                    </b>
                    까지 정할 수 있어요. 시작한 뒤에는 <b>늘리는 것만</b> 됩니다.
                  </>
                ) : (
                  <>
                    멤버가 참여한 뒤에는 <b>늘리는 것만</b> 돼요 — 지금 {challenge.maxMembers}명에서{' '}
                    {MEMBERS_MAX}명까지.
                  </>
                )}
              </p>
              <FieldError name="maxMembers" />
            </div>
          )}

          {full ? (
            <div className={formStyles.field}>
              <span className={formStyles.label}>기간</span>
              <div className={formStyles.dateRow}>
                <div className={formStyles.field}>
                  <label htmlFor={startedAtId} className={formStyles.label}>
                    시작일
                  </label>
                  {/* 날짜 입력은 비제어로 둔다 — 직접 타이핑하는 값을 매 키 덮으면 글자마다 리셋된다 (§6-1) */}
                  <StartDateInput id={startedAtId} />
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
          ) : (
            <LockedField
              label="기간"
              value={`${formatShortDate(challenge.startedAt, today)} ~ ${formatShortDate(challenge.endedAt, today)}`}
              reason="멤버가 참여한 뒤에는 기간을 바꿀 수 없어요"
            />
          )}

          {full ? (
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
          ) : (
            <LockedField
              label="루틴 이름"
              value={challenge.routineTitle}
              reason="멤버가 참여한 뒤에는 루틴 이름을 바꿀 수 없어요"
            />
          )}

          {/* 요일도 반복 주기의 일부다 — 참여자가 보고 동의한 조건이라 언제나 바꿀 수 없다 */}
          <LockedField
            label="카테고리 · 반복 주기"
            value={`${category ? `${category.icon} ${category.name}` : challenge.categoryCode} · ${scheduleLabel(challenge)}`}
            reason="참여자가 보고 동의한 조건이라 언제나 바꿀 수 없어요"
          />
        </div>
      </Dialog>
    </FormProvider>
  )
}

export default EditChallengeDialog
