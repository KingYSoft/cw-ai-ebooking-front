<template>
  <FPageLayout :card-loading="cardLoading" :skeleton-loading="skeletonLoading">
    <template #filter>
      <PageFilterBar
        v-model:input-search-data="inputSearchData"
        :search-cols="rescols('c12l2m2')"
        @on-search="onSearch"
      >
        <v-col :cols="rescols('c12l6m6')">
          <div class="d-flex align-center ga-1">
            <v-select
              v-model="inputSearchData.field1.key"
              auto-select-first
              density="compact"
              hide-details
              item-title="title"
              item-value="key"
              :items="inputSearchData.field1.keyItems"
              max-width="120"
              variant="underlined"
            />

            <FDatePicker
              v-model:date-value="inputSearchData.field1.start"
              :date-props="{ placeholder: emailText('startDate'), clearable: true }"
              :max="inputSearchData.field1.end || '2099-12-31'"
              min="2000-01-01"
              min-width="auto"
              width="120"
            />
            -
            <FDatePicker
              v-model:date-value="inputSearchData.field1.end"
              :date-props="{ placeholder: emailText('endDate'), clearable: true }"
              max="2099-12-31"
              :min="inputSearchData.field1.start || '2000-01-01'"
              min-width="auto"
              width="120"
            />
          </div>
        </v-col>
      </PageFilterBar>
    </template>

    <FTableLayout
      ref="refTableLayout"
      :headers="headers"
      item-value="email_id"
      :items="tblItems"
      :max-height="maxHeight"
      striped="even"
      :title="emailText('title')"
      virtual
      @row-click="onRowClick"
    >
      <template #item.subject="{ item }">
        <v-btn class="email-subject" color="primary" variant="text" @click="openDetail(item)">
          {{ item.subject }}
        </v-btn>
      </template>

      <template #bottom>
        <v-divider />

        <FDataTableFooter
          v-model:page-obj="pageObj"
          :total-count="totalCount"
          @query-tbl="queryData"
        />
      </template>
    </FTableLayout>

    <v-navigation-drawer v-model="detailVisible" location="right" temporary width="680">
      <v-card class="email-detail-card" :loading="detailLoading" rounded="0">
        <v-card-title class="email-detail-header d-flex align-center justify-space-between py-3">
          <span class="text-subtitle-1 font-weight-bold">{{ emailText('detailTitle') }}</span>

          <v-btn icon="mdi-close" size="small" variant="text" @click="detailVisible = false" />
        </v-card-title>

        <v-divider />

        <v-card-text v-if="selectedEmail" class="email-detail-body pa-5">
          <h2 class="text-h6 mb-2">{{ selectedEmail.subject }}</h2>

          <div class="text-body-2 text-medium-emphasis">
            {{ emailText('sender') }}: {{ selectedEmail.sender }}
          </div>

          <div class="text-body-2 text-medium-emphasis">
            {{ emailText('date') }}: {{ selectedEmail.date }}
          </div>

          <div class="text-body-2 text-medium-emphasis">
            {{ emailText('size') }}: {{ selectedEmail.size }}
          </div>

          <v-divider class="my-5" />

          <div class="email-body" v-html="selectedEmail.bodyHtml" />
        </v-card-text>
      </v-card>
    </v-navigation-drawer>
  </FPageLayout>
</template>

<script setup>
  import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
  import { useDisplay, useLocale } from 'vuetify'
  import { emailBookingDetail, emailBookingQueryPage } from '@/api/email-booking'
  import FDataTableFooter from '@/components/FDataTableFooter.vue'
  import FDatePicker from '@/components/FDatePicker.vue'
  import FPageLayout from '@/components/FPageLayout.vue'
  import FTableLayout from '@/components/FTableLayout.vue'
  import PageFilterBar from '@/components/PageFilterBar.vue'
  import { useLayoutCols } from '@/composables/useLayoutCols'
  import { useAppStore } from '@/stores/app'
  import { createPoller } from '@/utils/poll'

  defineOptions({ name: 'Email' })
  definePage({
    name: 'email',
    icon: 'mdi-email-outline',
    menu: true,
    order: 2,
    meta: {
      keepAlive: false,
      requiresAuth: true,
      isLayout: true,
    },
  })

  const { height } = useDisplay()
  const { t } = useLocale()
  const { rescols } = useLayoutCols()
  const appStore = useAppStore()
  const emailText = key => t(`$vuetify.custom.emailPage.${key}`)

  const contentHeight = computed(() => height.value - 65 - 35)
  const maxHeight = computed(() => contentHeight.value - 12 - 65 - 52 - 14)
  const skeletonLoading = ref(true)
  const cardLoading = ref(false)
  const detailLoading = ref(false)
  const refTableLayout = ref(null)

  const headers = computed(() => [
    { title: emailText('sender'), key: 'sender', align: 'start', minWidth: '220px' },
    { title: emailText('subject'), key: 'subject', align: 'start', minWidth: '320px' },
    { title: emailText('date'), key: 'date', align: 'start', minWidth: '180px' },
    { title: emailText('size'), key: 'size', align: 'end', minWidth: '100px' },
  ])

  const pageObj = ref({
    pageSize: 100,
    pageIndex: 1,
    items: [
      { value: 100, title: '100' },
      { value: 200, title: '200' },
      { value: 500, title: '500' },
      { value: 1000, title: '1000' },
    ],
  })
  const totalCount = ref(0)
  const tblItems = ref([])

  const inputSearchData = ref({
    field1: {
      key: 'date',
      keyItems: [{ key: 'date', title: emailText('date') }],
      start: '',
      end: '',
    },
  })

  const detailVisible = ref(false)
  const selectedEmail = ref(null)

  function formatDateTime(value) {
    if (!value) {
      return ''
    }
    return appStore.utils.formatUTCTime(value, 'yyyy-MM-dd HH:mm')
  }

  function formatSize(bytes) {
    const size = Number(bytes)
    if (!Number.isFinite(size) || size < 0) {
      return ''
    }
    if (size < 1024) {
      return `${size} B`
    }
    if (size < 1024 * 1024) {
      const kb = size / 1024
      return `${Number.isInteger(kb) ? kb : kb.toFixed(1)} KB`
    }
    const mb = size / (1024 * 1024)
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`
  }

  function mapEmailRow(item) {
    return {
      ...item,
      email_id: item.email_id ?? item.id,
      date: formatDateTime(item.email_receive_date),
      size: formatSize(item.email_size),
    }
  }

  function buildQueryPayload() {
    const payload = {
      skipCount: (pageObj.value.pageIndex - 1) * pageObj.value.pageSize,
      maxResultCount: pageObj.value.pageSize,
    }
    const start = inputSearchData.value.field1.start
    const end = inputSearchData.value.field1.end
    if (start) {
      payload.startDate = `${start}T00:00:00`
    }
    if (end) {
      payload.endDate = `${end}T23:59:59`
    }
    return payload
  }

  let disposed = false

  const queryData = async ({ silent = false } = {}) => {
    if (disposed) {
      return
    }
    if (!silent) {
      cardLoading.value = true
    }
    try {
      const { success, data } = await emailBookingQueryPage(buildQueryPayload())
      if (disposed) {
        return
      }
      skeletonLoading.value = false
      if (success && data) {
        tblItems.value = (data.items ?? []).map(mapEmailRow)
        totalCount.value = data.totalCount ?? 0
      } else {
        tblItems.value = []
        totalCount.value = 0
      }
      nextTick(() => {
        if (disposed) {
          return
        }
        refTableLayout.value?.initHeaders?.()
        refTableLayout.value?.initScrollListener?.()
      })
    } catch (error) {
      if (disposed) {
        return
      }
      console.error('Query email booking failed:', error)
      skeletonLoading.value = false
      tblItems.value = []
      totalCount.value = 0
    } finally {
      if (!silent && !disposed) {
        cardLoading.value = false
      }
    }
  }

  const poller = createPoller(() => queryData({ silent: true }), 15_000, {
    shouldSkip: () => disposed || cardLoading.value,
  })

  function onSearch() {
    pageObj.value.pageIndex = 1
    queryData()
    poller.restart()
  }

  async function openDetail(item) {
    const emailId = item?.email_id ?? item?.id
    if (!emailId) {
      return
    }

    detailVisible.value = true
    detailLoading.value = true
    selectedEmail.value = {
      ...item,
      bodyHtml: '',
    }

    try {
      const { success, data } = await emailBookingDetail(emailId)
      if (success && data) {
        selectedEmail.value = {
          ...mapEmailRow(data),
          bodyHtml: data.email_content || '',
        }
      }
    } catch (error) {
      console.error('Query email detail failed:', error)
    } finally {
      detailLoading.value = false
    }
  }

  function onRowClick(event, { item }) {
    if (event?.target?.closest('button, a, input, textarea, [role="button"]')) {
      return
    }
    openDetail(item)
  }

  queryData()
  poller.start()

  onBeforeUnmount(() => {
    disposed = true
    poller.stop()
  })
</script>

<style scoped>
  .email-subject {
    justify-content: flex-start;
    max-width: 100%;
    height: auto;
    min-height: auto;
    min-width: 0;
    padding-inline: 0;
    font-size: inherit;
    font-weight: inherit;
    letter-spacing: inherit;
    line-height: inherit;
    text-transform: none;
  }

  .email-body {
    min-height: 120px;
    line-height: 1.7;
  }

  .email-body :deep(p) {
    margin-bottom: 16px;
  }

  .email-body :deep(h3) {
    margin-bottom: 12px;
  }

  .email-body :deep(ul) {
    margin: 0 0 16px 24px;
  }

  .email-body :deep(table) {
    width: 100%;
    margin-bottom: 16px;
    border-collapse: collapse;
  }

  .email-body :deep(th),
  .email-body :deep(td) {
    padding: 8px 10px;
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    text-align: left;
  }

  .email-detail-card {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .email-detail-header {
    flex: 0 0 auto;
  }

  .email-detail-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
</style>
