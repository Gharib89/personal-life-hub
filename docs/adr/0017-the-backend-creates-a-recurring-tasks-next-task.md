# The backend creates a Recurring Task's next Task, when it applies the completion

When a device uploads the change that completes a Recurring Task, the write API applies it and, in the same transaction under the Task's row lock, creates the next Task at the rule's next due date with the same Subtasks uncompleted, then records it on the completed Task (`next_task_id`). The device only completes the Task; the next Task reaches it through sync.

We chose this because two devices, or one device re-sending after a lost answer, can each upload a completion, and the glossary's Recurring Task promises exactly one next Task. A Task that already names its next Task is not rolled again, and the row lock makes that check and the insert one step, which no device-side create can promise. It also keeps the rule's arithmetic (ADR 0008's pattern set, the count left, a month that lacks the date) in the backend, which owns business rules.

## Considered Options

- **The device creates the next Task as it completes the Task**: rejected, since two devices completing the same Task offline would each create one, and the app would carry a copy of the rule's arithmetic.

## Consequences

- Offline, the next Task appears only after the completion syncs.
- Reopening a completed Recurring Task leaves its next Task in place, and completing it again creates no second one.
