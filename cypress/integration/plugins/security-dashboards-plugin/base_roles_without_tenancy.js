/*
 * Copyright OpenSearch Contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { BASE_PATH } from '../../../utils/base_constants';
import { ADMIN_AUTH } from '../../../utils/commands';

if (Cypress.env('SECURITY_ENABLED') && !Cypress.env('MULTITENANCY_ENABLED')) {
  describe('Base Dashboards roles without multi-tenancy', () => {
    const backend = Cypress.env('openSearchUrl');
    const securityApi = `${backend}/_plugins/_security/api`;
    const savedObjects = `${BASE_PATH}/api/saved_objects`;
    const id = `base_roles_${Date.now()}`;
    const password = 'testUserPassword123!';
    const writer = {
      username: `${id}_writer`,
      role: 'base_dashboards_user',
    };
    const reader = {
      username: `${id}_reader`,
      role: 'base_dashboards_user_read_only',
    };
    const admin = {
      username: Cypress.env('username'),
      password: Cypress.env('password'),
    };
    const originalMappings = {};
    let originalMultitenancyEnabled;

    const login = (auth) => {
      cy.then(() => {
        ADMIN_AUTH.newUser = auth.username;
        ADMIN_AUTH.newPassword = auth.password;
      });
      cy.clearCookies();
      cy.login();
    };

    const loginAs = ({ username, role }) => {
      login({ username, password });
      cy.request(`${backend}/_plugins/_security/authinfo`).then(({ body }) => {
        expect(body.user_name).to.equal(username);
        expect(body.roles).to.deep.equal([role]);
      });
      cy.request(`${BASE_PATH}/api/v1/auth/authinfo`)
        .its('body.user_name')
        .should('eq', username);
    };

    const requestObject = (method, objectId, title) =>
      cy.request({
        method,
        url: `${savedObjects}/index-pattern/${objectId}`,
        headers: { 'osd-xsrf': true },
        failOnStatusCode: false,
        ...(title && { body: { attributes: { title } } }),
      });

    before(() => {
      login(admin);
      cy.request(`${securityApi}/tenancy/config`).then(({ body }) => {
        originalMultitenancyEnabled = body.multitenancy_enabled;
        cy.changeDefaultTenant({ multitenancy_enabled: false });
      });
      [writer, reader].forEach(({ username, role }) => {
        cy.createInternalUser(username, { password });
        cy.request({
          url: `${securityApi}/rolesmapping/${role}`,
          failOnStatusCode: false,
        }).then(({ status, body }) => {
          expect(status).to.be.oneOf([200, 404]);
          const {
            users = [],
            backend_roles = [],
            hosts = [],
            and_backend_roles = [],
          } = body[role] || {};
          const mapping = { users, backend_roles, hosts, and_backend_roles };
          originalMappings[role] = status === 200 ? mapping : null;
          cy.createRoleMapping(role, {
            ...mapping,
            users: [...users, username],
          });
        });
      });
    });

    after(() => {
      login(admin);
      [reader.username, writer.username, `${id}_denied`].forEach((objectId) => {
        requestObject('DELETE', objectId);
      });
      [writer, reader].forEach(({ username, role }) => {
        const mapping = originalMappings[role];
        if (mapping) {
          cy.createRoleMapping(role, mapping);
        } else if (mapping === null) {
          cy.request('DELETE', `${securityApi}/rolesmapping/${role}`);
        }
        cy.request({
          method: 'DELETE',
          url: `${securityApi}/internalusers/${username}`,
          failOnStatusCode: false,
        });
      });
      if (originalMultitenancyEnabled !== undefined) {
        cy.changeDefaultTenant({
          multitenancy_enabled: originalMultitenancyEnabled,
        });
      }
    });

    it('opens the Dashboards home page as a reader before any index patterns exist', () => {
      loginAs(reader);
      cy.visit(`${BASE_PATH}/app/home`, { excludeTenant: true });
      cy.location('pathname').should('include', '/app/home');
      cy.get('#user-icon-btn').should('be.visible').click();
      cy.contains('Application Not Found').should('not.exist');
      cy.contains('button', 'Switch tenants').should('not.exist');
      cy.request(`${savedObjects}/_find?type=index-pattern`)
        .its('body.total')
        .should('eq', 0);
    });

    it('lets a writer create, read, update, and delete a saved object', () => {
      loginAs(writer);
      requestObject('POST', writer.username, 'writer-original-*')
        .its('status')
        .should('eq', 200);
      requestObject('GET', writer.username)
        .its('body.attributes.title')
        .should('eq', 'writer-original-*');
      requestObject('PUT', writer.username, 'writer-updated-*')
        .its('status')
        .should('eq', 200);
      requestObject('GET', writer.username)
        .its('body.attributes.title')
        .should('eq', 'writer-updated-*');
      requestObject('DELETE', writer.username).its('status').should('eq', 200);
      requestObject('GET', writer.username).its('status').should('eq', 404);
    });

    it('lets a reader read an admin-seeded saved object and rejects writes', () => {
      login(admin);
      requestObject('POST', reader.username, 'reader-visible-*')
        .its('status')
        .should('eq', 200);
      loginAs(reader);
      requestObject('GET', reader.username)
        .its('body.attributes.title')
        .should('eq', 'reader-visible-*');
      requestObject('POST', `${id}_denied`, 'reader-create-*')
        .its('status')
        .should('eq', 403);
      requestObject('PUT', reader.username, 'reader-update-*')
        .its('status')
        .should('eq', 403);
      requestObject('DELETE', reader.username).its('status').should('eq', 403);
      requestObject('GET', reader.username)
        .its('body.attributes.title')
        .should('eq', 'reader-visible-*');
      requestObject('GET', `${id}_denied`).its('status').should('eq', 404);
    });
  });
}
