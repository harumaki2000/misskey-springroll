<!--
SPDX-FileCopyrightText: harumaki2000
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 700px; --MI_SPACER-min: 16px; --MI_SPACER-max: 32px;">
		<div class="_gaps_m">
			<div class="_gaps_s">
				<div>{{ i18n.ts.noteStarReaction }}</div>
				<div class="_buttons">
					<MkButton inline @click="chooseNoteStarReaction">
						<template #icon><MkReactionIcon :reaction="noteStarReactionPreview" noStyle></MkReactionIcon></template>
						{{ noteStarReactionLabel }}
					</MkButton>
					<MkButton inline subtle @click="resetNoteStarReaction">{{ i18n.ts.reset }}</MkButton>
				</div>
				<div>{{ i18n.ts.noteStarReactionDescription }}</div>
			</div>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import MkButton from '@/components/MkButton.vue';
import MkReactionIcon from '@/components/MkReactionIcon.vue';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { prefer } from '@/preferences.js';
import { reactionPicker } from '@/utility/reaction-picker.js';
import { DEFAULT_NOTE_STAR_REACTION } from '@/preferences/def.js';

const noteStarReaction = prefer.model('noteStarReaction');
const noteStarReactionPreview = computed(() => noteStarReaction.value || DEFAULT_NOTE_STAR_REACTION);
const noteStarReactionLabel = computed(() => noteStarReactionPreview.value.replace('@.', ''));
const isNoteStarReactionDefault = computed(() => noteStarReaction.value === DEFAULT_NOTE_STAR_REACTION);

function chooseNoteStarReaction(ev: MouseEvent) {
	const target = (ev.currentTarget ?? ev.target) as HTMLElement | null;
	reactionPicker.show(target, null, (reaction) => {
		if (noteStarReaction.value === reaction) return;
		noteStarReaction.value = reaction;
	});
}

function resetNoteStarReaction() {
	if (isNoteStarReactionDefault.value) return;
	noteStarReaction.value = DEFAULT_NOTE_STAR_REACTION;
}

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts.springrollSettings,
	icon: 'ti ti-sparkles',
}));
</script>
