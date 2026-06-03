/**
 * DI token for the Elasticsearch client. Kept in its own module to avoid a
 * circular import between elasticsearch.module.ts and the services that inject
 * the client (which previously left the token undefined at injection time).
 */
export const ELASTICSEARCH_CLIENT = 'ELASTICSEARCH_CLIENT';
