import { Inject, Injectable } from '@nestjs/common';
import { type Db, type Document, type MongoClient, ObjectId } from 'mongodb';
import { MONGO_CLIENT } from '../infra/tokens.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string | null;
  banned: boolean;
  locale: string | null;
}

export interface AuthMember {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  createdAt: Date;
}

export interface AuthOrg {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  createdAt: Date;
}

export interface AuthInvitation {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  status: string;
  expiresAt: Date;
  inviterId: string;
}

/** Better Auth's Mongo adapter stores ids/foreign keys as ObjectId. */
export function oid(id: string): ObjectId | string {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : id;
}

const str = (v: unknown): string => (v == null ? '' : String(v));

/**
 * Read access to Better Auth collections for hot paths (membership checks on every
 * request/socket event). Writes always go through the Better Auth API.
 */
@Injectable()
export class AuthDbService {
  private readonly db: Db;

  constructor(@Inject(MONGO_CLIENT) mongo: MongoClient) {
    this.db = mongo.db();
  }

  private col(name: string) {
    return this.db.collection(name);
  }

  static toUser(d: Document): AuthUser {
    return {
      id: str(d._id),
      name: d.name ?? '',
      email: d.email ?? '',
      image: d.image ?? null,
      role: d.role ?? null,
      banned: Boolean(d.banned),
      locale: d.locale ?? null,
    };
  }

  static toMember(d: Document): AuthMember {
    return {
      id: str(d._id),
      organizationId: str(d.organizationId),
      userId: str(d.userId),
      role: d.role ?? 'member',
      createdAt: d.createdAt,
    };
  }

  static toOrg(d: Document): AuthOrg {
    return {
      id: str(d._id),
      name: d.name,
      slug: d.slug,
      logo: d.logo ?? null,
      createdAt: d.createdAt,
    };
  }

  async findMember(orgId: string, userId: string): Promise<AuthMember | null> {
    const d = await this.col('member').findOne({ organizationId: oid(orgId), userId: oid(userId) });
    return d ? AuthDbService.toMember(d) : null;
  }

  async findMembers(orgId: string, userIds: string[]): Promise<AuthMember[]> {
    const docs = await this.col('member')
      .find({ organizationId: oid(orgId), userId: { $in: userIds.map(oid) } })
      .toArray();
    return docs.map(AuthDbService.toMember);
  }

  async listMembers(orgId: string): Promise<AuthMember[]> {
    const docs = await this.col('member').find({ organizationId: oid(orgId) }).toArray();
    return docs.map(AuthDbService.toMember);
  }

  async countMembers(orgId: string): Promise<number> {
    return this.col('member').countDocuments({ organizationId: oid(orgId) });
  }

  async listUserMemberships(userId: string): Promise<AuthMember[]> {
    const docs = await this.col('member').find({ userId: oid(userId) }).toArray();
    return docs.map(AuthDbService.toMember);
  }

  async findUser(userId: string): Promise<AuthUser | null> {
    const d = await this.col('user').findOne({ _id: oid(userId) as ObjectId });
    return d ? AuthDbService.toUser(d) : null;
  }

  async findUserByEmail(email: string): Promise<AuthUser | null> {
    const d = await this.col('user').findOne({ email: email.toLowerCase() });
    return d ? AuthDbService.toUser(d) : null;
  }

  async findUsers(userIds: string[]): Promise<AuthUser[]> {
    const docs = await this.col('user')
      .find({ _id: { $in: userIds.map(oid) as ObjectId[] } })
      .toArray();
    return docs.map(AuthDbService.toUser);
  }

  async findOrg(orgId: string): Promise<AuthOrg | null> {
    const d = await this.col('organization').findOne({ _id: oid(orgId) as ObjectId });
    return d ? AuthDbService.toOrg(d) : null;
  }

  async findOrgs(orgIds: string[]): Promise<AuthOrg[]> {
    const docs = await this.col('organization')
      .find({ _id: { $in: orgIds.map(oid) as ObjectId[] } })
      .toArray();
    return docs.map(AuthDbService.toOrg);
  }

  async listOrgs(): Promise<AuthOrg[]> {
    const docs = await this.col('organization').find({}).sort({ createdAt: -1 }).toArray();
    return docs.map(AuthDbService.toOrg);
  }

  async findInvitation(id: string): Promise<AuthInvitation | null> {
    const d = await this.col('invitation').findOne({ _id: oid(id) as ObjectId });
    if (!d) return null;
    return {
      id: str(d._id),
      organizationId: str(d.organizationId),
      email: d.email,
      role: d.role,
      status: d.status,
      expiresAt: d.expiresAt,
      inviterId: str(d.inviterId),
    };
  }

  async listSessionIds(userId: string): Promise<{ id: string; token: string }[]> {
    const docs = await this.col('session')
      .find({ userId: oid(userId) }, { projection: { _id: 1, token: 1 } })
      .toArray();
    return docs.map((d) => ({ id: str(d._id), token: d.token }));
  }

  async countUsers(): Promise<number> {
    return this.col('user').countDocuments({});
  }
}
