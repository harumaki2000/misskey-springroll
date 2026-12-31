<!--
SPDX-FileCopyrightText: harumaki2000
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 700px; --MI_SPACER-min: 16px; --MI_SPACER-max: 32px;">
		<div class="_gaps_m">
			<MkSelect v-model="registrationMode" :items="registrationModeDef" @update:modelValue="onChange_registrationMode">
				<template #label>{{ i18n.ts.registrationMode }}</template>
				<template #caption>
					<div>{{ i18n.ts.requireApplicationForSignupDescription }}</div>
				</template>
			</MkSelect>

			<MkSwitch v-if="registrationMode === 'approval'" v-model="requireApplicationReason" @change="onChange_requireApplicationReason">
				<template #label>{{ i18n.ts.requireApplicationReason }}</template>
			</MkSwitch>

			<MkInput v-if="registrationMode === 'approval'" v-model="applicationExpiryDays" type="number" manualSave @update:modelValue="onChange_applicationExpiryDays">
				<template #label>{{ i18n.ts.applicationExpiryDays }}</template>
				<template #caption>{{ i18n.ts.applicationExpiryDaysDescription }}</template>
			</MkInput>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkInput from '@/components/MkInput.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { fetchInstance } from '@/instance.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';

const meta = await misskeyApi('admin/meta');
const requireApplicationReason = ref(meta.requireApplicationReason);
const applicationExpiryDays = ref(meta.applicationExpiryDays);
const {
	model: registrationMode,
	def: registrationModeDef,
} = useMkSelect({
	items: [
		{ label: i18n.ts._registrationMode.open, value: 'open' },
		{ label: i18n.ts._registrationMode.approval, value: 'approval' },
		{ label: i18n.ts._registrationMode.invite, value: 'invite' },
	],
	initialValue: meta.disableRegistration ? 'invite' : meta.requireApplicationForSignup ? 'approval' : 'open',
});

async function onChange_registrationMode(value: string) {
	if (value === 'open') {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts.acknowledgeNotesAndEnable,
		});
		if (canceled) return;
	}

	os.apiWithDialog('admin/update-meta', {
		disableRegistration: value === 'invite',
		requireApplicationForSignup: value === 'approval',
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_applicationExpiryDays(value: number) {
	const days = Math.floor(value);
	if (Number.isNaN(days) || days < 0) return;
	os.apiWithDialog('admin/update-meta', {
		applicationExpiryDays: days,
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_requireApplicationReason(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		requireApplicationReason: value,
	}).then(() => {
		fetchInstance(true);
	});
}

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts.springrollSettings,
	icon: 'ti ti-sparkles',
}));
</script>
