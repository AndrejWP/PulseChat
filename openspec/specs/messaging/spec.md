# Messaging Specification

## Purpose

Контракт отправки сообщений через Socket.IO в PulseChat. Определяет, когда повторная отправка возвращает сохранённое сообщение и кто может получить подтверждение.

## Requirements

### Requirement: Message submission and retries

The service SHALL check membership before looking up a message and scope each clientMessageId to its sender. A repeated key in the same chat SHALL return the stored message even if the submitted content differs.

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
- **THEN** сервер подтверждает успех и возвращает «Встреча в 15» с deduplicated=true
- **AND** исходное сообщение остаётся без изменений

#### Scenario: Different chat
- **WHEN** участник двух чатов повторно использует свой ID из первого чата во втором
- **THEN** сервер возвращает ошибку без исходного сообщения, новой записи и нового события

#### Scenario: Access revoked
- **WHEN** пользователь повторяет запрос после исключения из чата
- **THEN** сервер отказывает в доступе без раскрытия сообщения, записи и отправки события
