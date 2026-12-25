# Spec Delta

## MODIFIED Requirements

### Requirement: Account service behind a switch

The deploy SHALL publish the account service only when the repository variable `ACCOUNT_DEPLOY` is `on`. While the switch is off, the other services and the site SHALL deploy as before. When the switch is on, the deploy SHALL apply the database migrations before it publishes the Worker, and a failure of either SHALL stop the site deploy as for the other Workers. The deploy SHALL NOT change the domain of the service and SHALL NOT need rights for the zone.

#### Scenario: The switch is off

- **WHEN** a commit with changes in `workers/account` gets into `master` and `ACCOUNT_DEPLOY` is not set
- **THEN** the account service is not published, and the site is published

#### Scenario: A migration fails

- **WHEN** the switch is on and a migration fails
- **THEN** the Worker and the site stay on the previous version

#### Scenario: The domain stays

- **WHEN** the switch is on and the deploy token has no rights for the zone
- **THEN** the new version of the service is published and answers on `account.trailroutine.com`
