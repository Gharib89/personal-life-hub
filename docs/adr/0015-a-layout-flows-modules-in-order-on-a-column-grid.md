# A Layout flows its Modules in order on a column grid, each with a span and a height

A Layout stores its Modules as an order, and each shown Module stores a span in columns and a height in rows. Cards wrap in that order: left to right in English, right to left in Arabic. The grid has 4 columns on wide screens (1024 px and up), 2 on medium (768 to 1023 px) and 1 on narrow ones, in rows of 80 px, and a span clamps to the columns available. The User resizes a card to any span and height, but never places it at a free position. We chose flow because the glossary has a phone's browser show the web Layout stacked in its order, and only a stored order makes that true without deriving one from coordinates. Flow also mirrors for Arabic with no coordinate flip, and it keeps reorder and resize as two separate actions, the way #39's acceptance criteria name them. The grid's columns, row unit and breakpoints are design-system tokens (#103). The arranging itself belongs to #39: an explicit Arrange mode with drag handles, built on `react-native-gesture-handler` and `react-native-reanimated` pinned at the versions Expo 58 already pulls in, with increase and decrease actions for screen readers.

## Considered Options

- **Free positions (x, y, width, height)**, as dashboard builders do: more freedom, but it needs collision rules, allows gaps, and leaves the stacked order on a phone to be derived from positions.
- **A fixed set of three sizes** (small, medium, large): resize by tap and one size meaning on every platform, rejected because the owner wants any span and height.
- **A 12-column grid in 40 px rows**: finer control, but too many sizes to land on by dragging on a touch screen.

## Consequences

- A stored span is the User's choice on a wide screen. On a medium or narrow screen it clamps, and is never rewritten.
- Each Module declares its own minimum and default size in grid units, from its feature's entry point, and the dashboard clamps every resize to them, so a card cannot be shrunk below what it can show. A placeholder Module has a minimum of 1 column by 2 rows and a default of 2 by 3. The largest size is every column by 8 rows.
