/*
 * Copyright OpenSearch Contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/// <reference types="cypress" />

import {
  SAMPLE_URL,
  BASE_PATH,
  delayTime,
  MARKDOWN_TEXT,
} from '../../../utils/constants';

import { skipOn } from '@cypress/skip-test';

let currentNotebookHash;

const testNotebookName = () => {
  let code = (Math.random() + 1).toString(36).substring(7);
  return `Test Notebook ${code}`;
};

const moveToNotebookHome = () => {
  cy.visit(`${BASE_PATH}/app/observability-notebooks#/`);
};

const makeTestNotebook = () => {
  let notebookName = testNotebookName();

  moveToNotebookHome();
  cy.get('a[data-test-subj="createNotebookPrimaryBtn"]').click();
  cy.get('input[data-test-subj="custom-input-modal-input"]').focus();
  cy.get('input[data-test-subj="custom-input-modal-input"]').type(notebookName);
  cy.get('button[data-test-subj="custom-input-modal-confirm-button"]').click();

  cy.contains(`Notebook "${notebookName}" successfully created`);

  cy.get('[data-test-subj="notebookTitle"]')
    .contains(notebookName)
    .should('exist');

  // e.g. "#/<notebook-id>", used to reopen the notebook if the app bounces home
  cy.location('hash').then((hash) => {
    currentNotebookHash = hash;
  });
  return notebookName;
};

const EDITOR_SELECTOR = 'textarea[data-test-subj="editorArea-0"]';
const CODE_BLOCK_SELECTOR = '[data-test-subj="paraInputCodeBlock-0"]';
const TOGGLE_INPUT_SELECTOR = '[data-test-subj="paragraphToggleInputBtn"]';
const ADD_CODE_BLOCK_SELECTOR =
  'button[data-test-subj="emptyNotebookAddCodeBlockBtn"]';

// After the add-code-block request succeeds, the app sometimes navigates back
// to the notebooks list instead of showing the new paragraph. Retry: re-add the
// paragraph if the notebook is open without one, or reopen the notebook by its
// URL if the app bounced to the list (then expand the collapsed paragraph).
const ensureEditor = (attemptsLeft) => {
  cy.get('body').then(($body) => {
    if ($body.find(EDITOR_SELECTOR).length > 0 || attemptsLeft <= 0) {
      return;
    }
    const notebookOpen =
      $body.find('[data-test-subj="notebookTitle"]').length > 0;
    if (notebookOpen && $body.find(ADD_CODE_BLOCK_SELECTOR).length > 0) {
      cy.log('No paragraph yet, adding code block again');
      cy.get(ADD_CODE_BLOCK_SELECTOR).click();
    } else if (notebookOpen) {
      // A reopened notebook shows the saved paragraph collapsed and unselected.
      // The editor only renders for the selected paragraph, so expand the input
      // first, then click the code block to select it.
      if ($body.find(CODE_BLOCK_SELECTOR).length > 0) {
        cy.log('Paragraph is expanded, selecting it');
        cy.get(CODE_BLOCK_SELECTOR).click({ force: true });
      } else {
        cy.log('Paragraph is collapsed, expanding it');
        cy.get(TOGGLE_INPUT_SELECTOR).click();
      }
    } else {
      cy.log('Redirected to notebooks list, reopening notebook');
      cy.visit(
        `${BASE_PATH}/app/observability-notebooks${currentNotebookHash}`
      );
      cy.get('[data-test-subj="notebookTitle"]').should('exist');
    }
    cy.wait(delayTime);
    ensureEditor(attemptsLeft - 1);
  });
};

const makeParagraph = () => {
  cy.get('[data-test-subj="globalLoadingIndicator"]').should('not.exist');
  cy.get(ADD_CODE_BLOCK_SELECTOR).click();
  cy.wait(delayTime);
  ensureEditor(5);
  cy.get(EDITOR_SELECTOR).should('exist');
};

const makePopulatedParagraph = () => {
  makeParagraph();
  cy.get('textarea[data-test-subj="editorArea-0"]').clear();
  cy.get('textarea[data-test-subj="editorArea-0"]').focus();
  cy.get('textarea[data-test-subj="editorArea-0"]').type(MARKDOWN_TEXT);
  cy.get('button[data-test-subj="runRefreshBtn-0"]').click();
  cy.get('textarea[data-test-subj="editorArea-0"]').should('not.exist');
  cy.get(`a[href="${SAMPLE_URL}"]`).should('exist');
  cy.get('code').contains('POST').should('exist');
};

const deleteNotebook = () => {
  cy.get('button[data-test-subj="notebook-delete-icon"]').click();
  cy.get('input[data-test-subj="delete-notebook-modal-input"]').type('delete');
  cy.get('button[data-test-subj="delete-notebook-modal-delete-button"]').should(
    'not.be.disabled'
  );
  cy.get(
    'button[data-test-subj="delete-notebook-modal-delete-button"]'
  ).click();
};

// Loads the notebooks list and waits for the loading indicator to clear.
const loadNotebooksTable = () => {
  moveToNotebookHome();
  // Let the table finish rendering; clicking select-all too early loses the selection
  cy.wait(delayTime * 3);
  cy.get('[data-test-subj="globalLoadingIndicator"]').should('not.exist');
};

const deleteAllNotebooks = () => {
  cy.intercept(
    'DELETE',
    `${BASE_PATH}/api/observability/notebooks/note/savedNotebook/**`
  ).as('deleteNotebook');

  cy.wait(delayTime * 3);
  loadNotebooksTable();

  cy.get('input[data-test-subj="checkboxSelectAll"]', {
    timeout: delayTime * 20,
  })
    .should('exist')
    .click();
  cy.get('button[data-test-subj="deleteSelectedNotebooks"]', {
    timeout: delayTime * 20,
  })
    .contains(/Delete \d+ notebooks?/)
    .should('exist');
  cy.get('button[data-test-subj="deleteSelectedNotebooks"]').click();
  cy.get('input[data-test-subj="delete-notebook-modal-input"]').type('delete');
  cy.get('button[data-test-subj="delete-notebook-modal-delete-button"]').should(
    'not.be.disabled'
  );
  cy.get(
    'button[data-test-subj="delete-notebook-modal-delete-button"]'
  ).click();

  cy.wait('@deleteNotebook', { timeout: delayTime * 20 })
    .its('response.statusCode')
    .should('eq', 200);
};

describe('Testing notebook actions', () => {
  beforeEach(() => {
    let notebookName = makeTestNotebook();
    cy.wrap({ name: notebookName }).as('notebook');
  });

  afterEach(() => {
    deleteNotebook();
  });

  it('Creates a code paragraph', () => {
    makeParagraph();

    cy.get('button[data-test-subj="runRefreshBtn-0"]').contains('Run').click();
    cy.get('div[data-test-subj="paragraphInputErrorText"]')
      .contains('Input is required.')
      .should('exist');
  });

  it('Renders markdown', () => {
    makePopulatedParagraph();
    cy.get('td').contains('b2').should('exist');
  });
});

describe('Test reporting integration if plugin installed', () => {
  beforeEach(() => {
    let notebookName = makeTestNotebook();
    cy.wrap({ name: notebookName }).as('notebook');
    cy.get('body').then(($body) => {
      skipOn($body.find('#reportingActionsButton').length <= 0);
    });
    makePopulatedParagraph();
    cy.get('.euiContextMenuPanel').should('not.exist');
    cy.get('button[data-test-subj="reporting-actions-button"]').should(
      'be.visible'
    );
    cy.get('button[data-test-subj="reporting-actions-button"]').click();
  });

  after(() => {
    deleteAllNotebooks();
  });

  it('Create in-context PDF report from notebook', () => {
    cy.get('button.euiContextMenuItem:nth-child(1)')
      .contains('Download PDF')
      .click({ force: true });
    cy.get('body')
      .contains('Please continue report generation in the new tab')
      .should('exist');
  });

  it('Create in-context PNG report from notebook', () => {
    cy.get('button.euiContextMenuItem:nth-child(2)')
      .contains('Download PNG')
      .click({ force: true });
    cy.get('body')
      .contains('Please continue report generation in the new tab')
      .should('exist');
  });

  it('Create on-demand report definition from context menu', () => {
    cy.get('button.euiContextMenuItem:nth-child(3)')
      .contains('Create report definition')
      .click({ force: true });
    cy.location('pathname', { timeout: delayTime * 3 }).should(
      'include',
      '/reports-dashboards'
    );
    cy.get('#reportSettingsName').type('Create notebook on-demand report');
    cy.get('#createNewReportDefinition').click({ force: true });
  });

  it('View reports homepage from context menu', () => {
    cy.get('button.euiContextMenuItem:nth-child(4)')
      .contains('View reports')
      .click({ force: true });
    cy.location('pathname', { timeout: delayTime * 3 }).should(
      'include',
      '/reports-dashboards'
    );
  });
});
