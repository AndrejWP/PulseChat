## MODIFIED Requirements

### Requirement: Message submission and retries

The service SHALL check membership before looking up a message and scope each clientMessageId to its sender. For the same sender and chat, the service SHALL compare trimmed, case-sensitive content. It SHALL return the stored message only for an identical retry and reject different content with CONTENT_CONFLICT. The client SHALL keep the rejected text available for explicit resend with a new ID.

#### Scenario: First submission
- **WHEN** участник отправляет корректный send_message с новым для него clientMessageId
- **THEN** сервер сохраняет сообщение и публикует message_created
- **AND** подтверждает запись с ok=true и deduplicated=false

#### Scenario: Identical retry
- **WHEN** тот же участник повторяет отправку с тем же ID, чатом и текстом
- **THEN** сервер возвращает исходное сообщение с ok=true и deduplicated=true
- **AND** не создаёт вторую запись и не публикует новое событие

#### Scenario: Changed content for the same key
- **GIVEN** сервер сохранил «Встреча в 15» в чате C для отправителя A с ключом K
- **WHEN** A повторно использует K в C с текстом «Встреча в 16»
- **THEN** сервер возвращает ok=false, code=CONTENT_CONFLICT и описание ошибки без полей message и deduplicated
- **AND** в чате остаётся только «Встреча в 15», сервер не публикует новое событие

#### Scenario: Different chat
- **WHEN** участник двух чатов повторно использует свой ID из первого чата во втором
- **THEN** сервер возвращает ошибку без исходного сообщения, новой записи и нового события

#### Scenario: Access revoked
- **WHEN** пользователь повторяет запрос после исключения из чата
- **THEN** сервер отказывает в доступе без раскрытия сообщения, записи и отправки события

#### Scenario: Outer whitespace
- **WHEN** после «  Встреча в 15  » участник повторяет отправку с тем же ключом и текстом «Встреча в 15»
- **THEN** сервер возвращает исходное сообщение с deduplicated=true без новой записи и рассылки

#### Scenario: Same key from another sender
- **GIVEN** участник A уже использовал K в чате C, а участник B ещё не использовал K
- **WHEN** B отправляет в C сообщение с ключом K
- **THEN** сервер сохраняет отдельное сообщение от B, возвращает deduplicated=false и публикует message_created
- **AND** оба сообщения остаются видны в переписке

#### Scenario: Concurrent identical sends
- **WHEN** от одного участника одновременно приходят две одинаковые отправки с новым ключом
- **THEN** обе получают один серверный ID, одна с deduplicated=false, вторая с deduplicated=true
- **AND** сервер создаёт одну запись и один раз публикует событие

#### Scenario: Concurrent conflicting sends
- **WHEN** от участника одновременно приходят «Hello» и «hello» с новым общим ключом в том же чате
- **THEN** одна отправка успешна, другая получает CONTENT_CONFLICT
- **AND** в БД остаётся текст победившего запроса, опубликовано одно событие

#### Scenario: Explicit resend
- **GIVEN** получен CONTENT_CONFLICT в открытом чате
- **WHEN** пользователь видит отклонённый текст и сообщение об ошибке
- **THEN** клиент сохраняет этот текст без автоматической отправки и предлагает «Отправить как новое»
- **WHEN** пользователь нажимает кнопку
- **THEN** клиент отправляет отклонённый текст с новым ID, сохраняя текущий черновик
- **AND** после успеха исходное и новое сообщения видны после перезагрузки
