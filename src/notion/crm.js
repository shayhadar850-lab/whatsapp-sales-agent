import { getNotionClient } from './client.js';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';

export const DEAL_STAGES = ['lead', 'interested', 'negotiating', 'closed', 'follow-up'];

export function normalizePhone(phone) {
  return phone.replace(/\D/g, '');
}

export function validateDealStage(stage) {
  if (!DEAL_STAGES.includes(stage)) {
    throw new Error(`Invalid deal stage: ${stage}. Must be one of: ${DEAL_STAGES.join(', ')}`);
  }
  return stage;
}

export function parseCustomer(page) {
  const props = page.properties;
  return {
    id: page.id,
    name: props.Name?.title?.[0]?.plain_text || '',
    phone: props.Phone?.phone_number || '',
    language: props.Language?.select?.name || 'HE',
    status: props.Status?.select?.name || 'lead',
    totalSpent: props['Total Spent']?.number ?? 0,
    lastContact: props['Last Contact']?.date?.start || null,
    notes: props.Notes?.rich_text?.[0]?.plain_text || '',
  };
}

export function parseInteraction(page) {
  const props = page.properties;
  return {
    id: page.id,
    customerId: props.Customer?.relation?.[0]?.id || null,
    type: props.Type?.select?.name || '',
    content: props.Content?.rich_text?.[0]?.plain_text || '',
    timestamp: props.Timestamp?.date?.start || props.Date?.date?.start || null,
    outcome: props.Outcome?.rich_text?.[0]?.plain_text || '',
    notes: props.Notes?.rich_text?.[0]?.plain_text || '',
  };
}

class CRMService {
  #notion;

  constructor() {
    this.#notion = getNotionClient();
  }

  async findCustomerByPhone(phone) {
    const normalized = normalizePhone(phone);
    logger.debug(`Searching for customer with phone: ${normalized}`);

    const pages = await this.#notion.queryDatabase(config.notion.crmDbId, {
      filter: {
        property: 'Phone',
        phone_number: { equals: normalized },
      },
    });

    if (pages.length === 0) {
      logger.debug(`No customer found with phone: ${normalized}`);
      return null;
    }

    return parseCustomer(pages[0]);
  }

  async createCustomer({ name, phone, language = 'HE' }) {
    const normalized = normalizePhone(phone);
    logger.info(`Creating new customer: ${name} (${normalized})`);

    const page = await this.#notion.createPage(config.notion.crmDbId, {
      Name: { title: [{ text: { content: name } }] },
      Phone: { phone_number: normalized },
      Status: { select: { name: 'lead' } },
      'Last Contact': { date: { start: new Date().toISOString() } },
    });

    const customer = parseCustomer(page);
    logger.info(`Customer created: ${customer.id}`);
    return customer;
  }

  async updateCustomer(customerId, updates) {
    logger.debug(`Updating customer ${customerId}:`, updates);

    const properties = {};

    if (updates.name !== undefined) {
      properties.Name = { title: [{ text: { content: updates.name } }] };
    }
    if (updates.phone !== undefined) {
      properties.Phone = { phone_number: normalizePhone(updates.phone) };
    }
    if (updates.status !== undefined) {
      validateDealStage(updates.status);
      properties.Status = { select: { name: updates.status } };
    }
    if (updates.lastContact !== undefined) {
      properties['Last Contact'] = { date: { start: updates.lastContact } };
    }
    if (updates.notes !== undefined) {
      properties.Notes = { rich_text: [{ text: { content: updates.notes } }] };
    }

    const page = await this.#notion.updatePage(customerId, properties);
    logger.info(`Customer updated: ${customerId}`);
    return parseCustomer(page);
  }

  async addInteraction(customerId, interactionData) {
    // Interactions DB not yet configured — skip silently
    logger.debug(`addInteraction skipped for ${customerId} (DB not configured)`);
    return null;
  }

  async updateDealStage(customerId, stage) {
    validateDealStage(stage);
    logger.info(`Updating deal stage for customer ${customerId} to: ${stage}`);
    return this.updateCustomer(customerId, { status: stage });
  }

  async getCustomerHistory(customerId) {
    logger.debug(`Fetching interaction history for customer ${customerId}`);

    const pages = await this.#notion.queryDatabase(config.notion.crmDbId, {
      filter: {
        property: 'Customer',
        relation: { contains: customerId },
      },
      sorts: [{ property: 'Timestamp', direction: 'descending' }],
    });

    const interactions = pages.map(parseInteraction);
    logger.info(`Found ${interactions.length} interactions for customer ${customerId}`);
    return interactions;
  }
}

export const crmService = new CRMService();

export async function findCustomerByPhone(phone) {
  return crmService.findCustomerByPhone(phone);
}

export async function createCustomer(data) {
  return crmService.createCustomer(data);
}

export async function updateCustomer(customerId, updates) {
  return crmService.updateCustomer(customerId, updates);
}

export async function addInteraction(customerId, interactionData) {
  return crmService.addInteraction(customerId, interactionData);
}

export async function updateDealStage(customerId, stage) {
  return crmService.updateDealStage(customerId, stage);
}

export async function getCustomerHistory(customerId) {
  return crmService.getCustomerHistory(customerId);
}
