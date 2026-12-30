import { isParticipant } from '@inscriva/common/domain/registration';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { injectable } from 'inversify';
import type {
  ChoreAssignmentBulkDeleteQuery,
  ChoreAssignmentCreateData,
  ChoreAssignmentMemberData,
  ChoreAssignmentSuggestions,
  ChoreAssignmentUpdateData,
  ChoreAutoFillData,
  ChoreFairnessEntry,
  ChoreMemberRole,
  ChoreMemberRemovalQuery,
  ChoreMemberRemovalResult,
  ChoreRebalanceChange,
  ChoreRotationUnit,
  ChoreSeriesPlanData,
  ChoreSeriesPlanResult,
} from '@inscriva/common/entities';
import { and, optionalFilters } from '@prisma/orm-postgres/orm-client';
import type { ChoreSlot } from '#generated/prisma/client.js';
import {
  buildLedger,
  eligibleFor,
  type ExistingMember,
  fairnessOverview,
  groupAverages,
  type LedgerDuty,
  type MemberPick,
  type MovableDuty,
  type OccurrenceSpec,
  pickForOccurrence,
  planOccurrences,
  planRebalance,
  type PoolPerson,
  rankPeople,
  rankRooms,
  recordDuty,
  toPersonCandidates,
  toRoomCandidates,
} from '#app/choreAssignment/chore-planner';
import type { ChoreAssignmentWithRelations } from '#app/choreAssignment/chore-assignment.types';
import type { ChoreWithSlots } from '#app/chore/chore.types';
import { ulid } from '#utils/ulid';
import { eachDate, toDateString } from '#utils/date';

const assignmentsWithChore = () =>
  models()
    .ChoreAssignment.include('chore')
    .include('members', (members) => members.orderBy((row) => row.id.asc()));

const assignmentsWithSlots = () =>
  models()
    .ChoreAssignment.include('chore', (chore) => chore.include('slots'))
    .include('members', (members) => members.orderBy((row) => row.id.asc()));

@injectable()
export class ChoreAssignmentService {
  async getChoreAssignmentById(eventId: string, id: string) {
    return assignmentsWithChore().where({ id, eventId }).first();
  }

  async queryChoreAssignments(eventId: string) {
    return assignmentsWithChore()
      .where({ eventId })
      .orderBy([
        (assignment) => assignment.date.asc(),
        (assignment) => assignment.createdAt.asc(),
      ])
      .all();
  }

  async createChoreAssignment(
    eventId: string,
    chore: ChoreWithSlots,
    data: ChoreAssignmentCreateData,
  ) {
    return ormTransaction(async () => {
      let members: MemberPick[] = normalizeMembers(data.members ?? []);
      if (data.autoFill) {
        const ledger = await this.loadLedger(eventId);
        const pool = await this.loadPool(eventId);
        const spec = occurrenceSpec(
          chore,
          findSlot(chore, data.slotId),
          data.date,
          data.rotationUnit,
          data,
        );
        members = [
          ...members,
          ...pickForOccurrence(ledger, pool, spec, members),
        ];
      }

      const { id } = await models().ChoreAssignment.create({
        eventId,
        choreId: chore.id,
        slotId: data.slotId ?? null,
        rotationUnit: data.rotationUnit,
        date: data.date,
        note: data.note ?? null,
        headcount: data.headcount ?? null,
        supervisorCount: data.supervisorCount ?? null,
      });
      await this.addMembers(id, members);

      return found(await assignmentsWithChore().where({ id }).first());
    });
  }

  async updateChoreAssignmentById(id: string, data: ChoreAssignmentUpdateData) {
    const { members, ...fields } = data;

    return ormTransaction(async () => {
      found(await models().ChoreAssignment.where({ id }).updateFirst(fields));
      if (members !== undefined) {
        await this.removeMembers(id);
        await this.addMembers(id, normalizeMembers(members));
      }

      return found(await assignmentsWithChore().where({ id }).first());
    });
  }

  async deleteChoreAssignmentById(id: string) {
    found(await models().ChoreAssignment.where({ id }).deleteFirst());
  }

  /** Tops the assignment up to its headcount and supervisor count. */
  async fillChoreAssignment(eventId: string, id: string) {
    return ormTransaction(async () => {
      const before = found(await assignmentsWithSlots().where({ id }).first());
      if (!before.chore) {
        throw new ApiError(httpStatus.NOT_FOUND, 'Not found');
      }
      const ledger = await this.loadLedger(eventId);
      const pool = await this.loadPool(eventId);
      const spec = occurrenceSpec(
        before.chore,
        findSlot(before.chore, before.slotId),
        before.date,
        before.rotationUnit,
        before,
      );
      const picks = pickForOccurrence(ledger, pool, spec, before.members);

      await this.addMembers(id, picks);

      return found(await assignmentsWithChore().where({ id }).first());
    });
  }

  /**
   * The members auto-fill would add, without saving — for the edit dialog,
   * where the stored members of the assignment are being replaced anyway.
   */
  async autoFillMembers(
    eventId: string,
    chore: ChoreWithSlots,
    data: ChoreAutoFillData,
  ): Promise<MemberPick[]> {
    const [ledger, pool] = await Promise.all([
      this.loadLedger(eventId, data.assignmentId ? [data.assignmentId] : []),
      this.loadPool(eventId),
    ]);
    const spec = occurrenceSpec(
      chore,
      findSlot(chore, data.slotId),
      data.date,
      data.rotationUnit,
    );

    return pickForOccurrence(
      ledger,
      pool,
      {
        ...spec,
        headcount: data.headcount ?? spec.headcount,
        supervisorCount: data.supervisorCount ?? spec.supervisorCount,
      },
      normalizeMembers(data.members),
    );
  }

  /**
   * Plans one occurrence per selected day and slot, fairly, in date order.
   * Existing occurrences are skipped, topped up or replaced; only planned ones
   * are ever touched — done or cancelled duties are history. Without `assign`
   * the duties are created empty; with `existingOnly` none are created.
   */
  async planSeries(
    eventId: string,
    chore: ChoreWithSlots,
    data: ChoreSeriesPlanData,
  ): Promise<ChoreSeriesPlanResult> {
    const dates = eachDate(data.from, data.to);
    const slots: (ChoreSlot | null)[] =
      data.slotIds.length > 0
        ? chore.slots.filter((slot) => data.slotIds.includes(slot.id))
        : [null];

    return ormTransaction(async () => {
      const existing = await assignmentsWithChore()
        .where({ eventId, choreId: chore.id })
        .where((row) => and(row.date.gte(data.from), row.date.lte(data.to)))
        .orderBy((row) => row.createdAt.asc())
        .all();
      const existingByKey = new Map<string, ChoreAssignmentWithRelations>();
      for (const assignment of existing) {
        const key = occurrenceKey(assignment.date, assignment.slotId);
        if (!existingByKey.has(key)) {
          existingByKey.set(key, assignment);
        }
      }

      let skipped = 0;
      const occurrences: {
        spec: OccurrenceSpec;
        existing: ExistingMember[];
        slotId: string | null;
        target: ChoreAssignmentWithRelations | null;
        replace: boolean;
      }[] = [];

      for (const date of dates) {
        for (const slot of slots) {
          const slotId = slot?.id ?? null;
          const current = existingByKey.get(occurrenceKey(date, slotId));
          if (!current) {
            if (!data.existingOnly) {
              occurrences.push({
                spec: occurrenceSpec(chore, slot, date, data.rotationUnit),
                existing: [],
                slotId,
                target: null,
                replace: false,
              });
            }
            continue;
          }
          if (data.onConflict === 'SKIP' || current.status !== 'PLANNED') {
            skipped++;
            continue;
          }

          const replace = data.onConflict === 'REPLACE';
          occurrences.push({
            // Filling keeps the duty's own unit; replacing switches it.
            spec: occurrenceSpec(
              chore,
              slot,
              date,
              replace ? data.rotationUnit : current.rotationUnit,
              current,
            ),
            existing: replace ? [] : current.members,
            slotId,
            target: current,
            replace,
          });
        }
      }

      let picks: MemberPick[][] = [];
      if (data.assign ?? true) {
        const ledger = await this.loadLedger(
          eventId,
          occurrences.flatMap((o) =>
            o.replace && o.target ? [o.target.id] : [],
          ),
        );
        const pool = await this.loadPool(eventId);
        picks = planOccurrences(ledger, pool, occurrences);
      }

      const batchId = occurrences.some((o) => !o.target) ? ulid() : null;
      let created = 0;
      let filled = 0;
      let replaced = 0;

      for (const [index, occurrence] of occurrences.entries()) {
        const members = picks[index] ?? [];
        const target = occurrence.target;

        if (!target) {
          const { id } = await models().ChoreAssignment.create({
            eventId,
            choreId: chore.id,
            slotId: occurrence.slotId,
            batchId,
            rotationUnit: data.rotationUnit,
            date: occurrence.spec.date,
          });
          await this.addMembers(id, members);
          created++;
          continue;
        }

        // In place, so the duty keeps its id, note, counts and series.
        if (occurrence.replace) {
          await this.removeMembers(target.id);
          found(
            await models()
              .ChoreAssignment.where({ id: target.id })
              .updateFirst({ rotationUnit: data.rotationUnit }),
          );
          await this.addMembers(target.id, members);
          replaced++;
          continue;
        }

        if (members.length === 0) {
          continue;
        }
        await this.addMembers(target.id, members);
        filled++;
      }

      return {
        batchId: created > 0 ? batchId : null,
        created,
        filled,
        replaced,
        skipped,
      };
    });
  }

  async deleteChoreAssignments(
    eventId: string,
    query: ChoreAssignmentBulkDeleteQuery,
  ): Promise<number> {
    const { batchId, choreId, slotId, from, to } = query;

    return models()
      .ChoreAssignment.where({ eventId })
      .with(optionalFilters({ batchId, slotId }))
      .with(
        (rows) =>
          choreId !== undefined &&
          rows.where((row) => row.choreId.in([choreId].flat())),
      )
      .with((rows) => from && rows.where((row) => row.date.gte(from)))
      .with((rows) => to && rows.where((row) => row.date.lte(to)))
      .deleteAndCount();
  }

  /**
   * Takes a person off every planned duty in the range — for illness or an
   * early departure — optionally refilling each spot with the next-fairest
   * person. Nothing about their absence is stored.
   */
  async removeMember(
    eventId: string,
    registrationId: string,
    query: ChoreMemberRemovalQuery,
  ): Promise<ChoreMemberRemovalResult> {
    return ormTransaction(async () => {
      const { from, to } = query;
      const assignments = await assignmentsWithSlots()
        .where({ eventId, status: 'PLANNED' })
        .where((row) =>
          and(row.date.gte(from), row.members.some({ registrationId })),
        )
        .with((rows) => to && rows.where((row) => row.date.lte(to)))
        .orderBy([(row) => row.date.asc(), (row) => row.createdAt.asc()])
        .all();

      const ledger = await this.loadLedger(
        eventId,
        assignments.map((assignment) => assignment.id),
      );
      const fullPool = await this.loadPool(eventId);
      const pool = fullPool.filter((person) => person.id !== registrationId);

      let replaced = 0;
      for (const before of assignments) {
        const { chore } = before;
        if (!chore) {
          continue;
        }
        const remaining = before.members.filter(
          (member) => member.registrationId !== registrationId,
        );
        const removed = before.members.find(
          (member) => member.registrationId === registrationId,
        );

        let picks: MemberPick[] = [];
        if (query.replace && removed && !removed.missed) {
          const spec = occurrenceSpec(
            chore,
            findSlot(chore, before.slotId),
            before.date,
            'PERSON',
          );
          // Exactly one spot, in the removed person's role.
          const count = (role: ChoreMemberRole) =>
            remaining.filter((m) => m.role === role && !m.missed).length +
            (removed.role === role ? 1 : 0);
          picks = pickForOccurrence(
            ledger,
            pool,
            {
              ...spec,
              headcount: count('MEMBER'),
              supervisorCount: count('SUPERVISOR'),
            },
            remaining,
          );
        }
        for (const member of [...remaining, ...picks]) {
          if (!('missed' in member) || !member.missed) {
            recordDuty(
              ledger,
              member.registrationId,
              {
                choreId: before.choreId,
                date: before.date,
                effort: effortOf(chore, findSlot(chore, before.slotId)),
              },
              member.role,
            );
          }
        }

        await this.removeMembers(before.id, [registrationId]);
        await this.addMembers(before.id, picks);
        replaced += picks.length;
      }

      return { removed: assignments.length, replaced };
    });
  }

  async getSuggestions(
    eventId: string,
    chore: ChoreWithSlots,
    query: {
      unit: ChoreRotationUnit;
      role: ChoreMemberRole;
      date?: string | undefined;
      assignmentId?: string | undefined;
    },
  ): Promise<ChoreAssignmentSuggestions> {
    const [ledger, pool] = await Promise.all([
      this.loadLedger(eventId, query.assignmentId ? [query.assignmentId] : []),
      this.loadPool(eventId),
    ]);
    const candidates = eligibleFor(pool, query.role, chore.eligibility);
    const averages = groupAverages(ledger, pool);
    const ctx = {
      choreId: chore.id,
      date: query.date,
      balanceGroups: query.role === 'MEMBER' && chore.balanceGroups,
    };

    const unit = query.role === 'SUPERVISOR' ? 'PERSON' : query.unit;
    return {
      unit,
      role: query.role,
      candidates:
        unit === 'ROOM'
          ? toRoomCandidates(rankRooms(ledger, candidates, ctx), averages)
          : toPersonCandidates(rankPeople(ledger, candidates, ctx), averages),
    };
  }

  async getFairness(eventId: string): Promise<ChoreFairnessEntry[]> {
    const [ledger, pool] = await Promise.all([
      this.loadLedger(eventId, [], toDateString(new Date())),
      this.loadPool(eventId),
    ]);
    return fairnessOverview(ledger, pool);
  }

  /**
   * Swaps that even out the load, without saving them. Only upcoming planned
   * duties may change hands — today's are left alone.
   */
  async previewRebalance(eventId: string): Promise<ChoreRebalanceChange[]> {
    const today = toDateString(new Date());
    const [assignments, pool] = await Promise.all([
      this.loadDuties(eventId),
      this.loadPool(eventId),
    ]);

    const fixed: LedgerDuty[] = [];
    const movable: MovableDuty[] = [];
    for (const assignment of assignments) {
      const duty: LedgerDuty = {
        choreId: assignment.choreId,
        date: assignment.date,
        effort: assignment.choreSlot?.effort ?? assignment.chore.effort,
        status: assignment.status,
        members: assignment.members,
      };
      if (assignment.status === 'PLANNED' && duty.date > today) {
        movable.push({
          ...duty,
          id: assignment.id,
          eligibility: assignment.chore.eligibility,
          unit: assignment.rotationUnit,
          headcount:
            assignment.headcount ??
            assignment.choreSlot?.headcount ??
            assignment.chore.defaultCount ??
            0,
        });
      } else {
        fixed.push(duty);
      }
    }

    return planRebalance(fixed, movable, pool);
  }

  // Applies a preview; refused whole if the duties changed since.
  async applyRebalance(
    eventId: string,
    changes: ChoreRebalanceChange[],
  ): Promise<number> {
    const byAssignment = Map.groupBy(changes, (change) => change.assignmentId);

    await ormTransaction(async () => {
      for (const [assignmentId, group] of byAssignment) {
        const assignment = await models()
          .ChoreAssignment.where({
            id: assignmentId,
            eventId,
            status: 'PLANNED',
          })
          .include('members')
          .first();
        const current = new Set<string>(
          assignment?.members.map((m) => m.registrationId) ?? [],
        );
        const leaving = new Set(group.flatMap((c) => c.fromRegistrationIds));
        const stale =
          !assignment ||
          group.some(
            (c) =>
              c.fromRegistrationIds.some(
                (id) =>
                  !assignment.members.some(
                    (m) => m.registrationId === id && m.role === c.role,
                  ),
              ) ||
              c.toRegistrationIds.some(
                (id) => current.has(id) && !leaving.has(id),
              ),
          );
        if (stale) {
          throw new ApiError(
            httpStatus.CONFLICT,
            'The duties changed in the meantime',
          );
        }

        // Out first, then in, so people trading places within a duty don't
        // collide on the unique member key.
        await this.removeMembers(assignmentId, [...leaving]);
        await this.addMembers(
          assignmentId,
          group.flatMap((change) =>
            change.toRegistrationIds.map((registrationId) => ({
              registrationId,
              role: change.role,
            })),
          ),
        );
      }
    });

    return changes.length;
  }

  private async addMembers(
    choreAssignmentId: string,
    members: { registrationId: string; role: ChoreMemberRole }[],
  ) {
    if (members.length > 0) {
      await models().ChoreAssignmentMember.createAndCount(
        members.map((member) => ({ ...member, choreAssignmentId })),
      );
    }
  }

  /** Those named, or all of them. */
  private async removeMembers(
    choreAssignmentId: string,
    registrationIds?: string[],
  ) {
    await models()
      .ChoreAssignmentMember.where({ choreAssignmentId })
      .with(
        (rows) =>
          registrationIds !== undefined &&
          rows.where((row) => row.registrationId.in(registrationIds)),
      )
      .deleteAndCount();
  }

  /** The event's duties, with what their load is measured by. */
  private async loadDuties(eventId: string) {
    return models()
      .ChoreAssignment.where({ eventId })
      .include('chore')
      .include('choreSlot')
      .include('members')
      .all();
  }

  private async loadLedger(
    eventId: string,
    excludeIds: string[] = [],
    today?: string,
  ) {
    const assignments = (await this.loadDuties(eventId)).filter(
      ({ id }) => !excludeIds.includes(id),
    );

    return buildLedger(
      assignments.map((assignment): LedgerDuty => ({
        choreId: assignment.choreId,
        date: assignment.date,
        effort: assignment.choreSlot?.effort ?? assignment.chore.effort,
        status: assignment.status,
        members: assignment.members,
      })),
      today,
    );
  }

  private async loadPool(eventId: string): Promise<PoolPerson[]> {
    const registrations = await models()
      .Registration.select('id', 'role', 'group')
      .where({ eventId, status: 'ACCEPTED' })
      .include('bed', (bed) => bed.select('roomId'))
      .all();

    return registrations.map((registration) => ({
      id: registration.id,
      staff: !isParticipant(registration.role),
      group: registration.group,
      roomId: registration.bed?.roomId ?? null,
    }));
  }
}

interface OwnCounts {
  headcount?: number | null | undefined;
  supervisorCount?: number | null | undefined;
}

// The duty's own counts win, then the slot's, then the chore's.
function occurrenceSpec(
  chore: ChoreWithSlots,
  slot: ChoreSlot | null,
  date: string,
  unit: ChoreRotationUnit,
  own: OwnCounts = {},
): OccurrenceSpec {
  return {
    choreId: chore.id,
    date,
    unit,
    effort: effortOf(chore, slot),
    eligibility: chore.eligibility,
    balanceGroups: chore.balanceGroups,
    headcount: own.headcount ?? slot?.headcount ?? chore.defaultCount ?? 0,
    supervisorCount:
      own.supervisorCount ?? slot?.supervisorCount ?? chore.supervisorCount,
  };
}

function effortOf(chore: ChoreWithSlots, slot: ChoreSlot | null) {
  return slot?.effort ?? chore.effort;
}

function findSlot(
  chore: ChoreWithSlots,
  slotId: string | null | undefined,
): ChoreSlot | null {
  return chore.slots.find((slot) => slot.id === slotId) ?? null;
}

// Duplicates collapse to the first entry.
function normalizeMembers(members: ChoreAssignmentMemberData[]) {
  const seen = new Set<string>();
  return members
    .filter(({ registrationId }) => {
      if (seen.has(registrationId)) {
        return false;
      }
      seen.add(registrationId);
      return true;
    })
    .map((member) => ({
      registrationId: member.registrationId,
      role: member.role ?? 'MEMBER',
      missed: member.missed ?? false,
    }));
}

function occurrenceKey(date: string, slotId: string | null): string {
  return `${date}|${slotId ?? ''}`;
}
