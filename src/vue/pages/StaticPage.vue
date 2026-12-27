<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdown } from '../markdown';
import { useMeta } from '../composables/useMeta';
import contactMd from '../../content/contact.md?raw';
import privacyMd from '../../content/privacy.md?raw';
import deleteMd from '../../content/delete-account.md?raw';

const props = defineProps<{ source: 'about' | 'contact' | 'privacy' | 'delete-account' | 'social' | 'submit' }>();

const documents = {
  contact: { title: 'যোগাযোগ', body: contactMd },
  privacy: { title: 'গোপনীয়তা নীতি', body: privacyMd },
  'delete-account': { title: 'অ্যাকাউন্ট মুছুন', body: deleteMd },
} as const;

const document_ = computed(() => (props.source in documents ? documents[props.source as keyof typeof documents] : null));
const title = computed(() =>
  document_.value?.title
    ?? ({ about: 'আমাদের কথা', social: 'সামাজিক কার্যকলাপ', submit: 'লেখা জমা দিন' } as Record<string, string>)[props.source]
    ?? 'নিংশিং চে'
);
const html = computed(() => (document_.value ? renderMarkdown(document_.value.body) : ''));

useMeta(() => ({ title: title.value }));
</script>

<template>
  <div class="container container--narrow page--gap">
    <header class="list-head">
      <h1 class="section-title">{{ title }}</h1>
    </header>

    <div v-if="document_" class="article__body prose" v-html="html"></div>

    <div v-else-if="source === 'about'" class="article__body prose">
      <p>নিংশিং চে একটি অনলাইন তথ্যকোষ, যেখানে বিষ্ণুপ্রিয়া মণিপুরি ভাষার সাহিত্য, সংস্কৃতি, ইতিহাস আর লোকজীবন একসাথে জড়ো করা হয়।</p>
      <p>আমাদের লক্ষ্য সরল: নিজের ঠারে লেখা সংরক্ষণ করা, নতুন লেখক তৈরি করা, আর প্রবাসে থাকা মানুষদের কাছে সেই লেখা পৌঁছে দেওয়া।</p>
      <h2>কী পাবেন</h2>
      <ul>
        <li>নিবন্ধ, ফিচার ও বিশেষ রচনা</li>
        <li>বই ও প্রকাশনা — সরাসরি পড়ার সুবিধা</li>
        <li>সঙ্গীত সংগ্রহ ও শোনার ব্যবস্থা</li>
        <li>ফোরাম — ভাষা ও সংস্কৃতি নিয়ে খোলা আলোচনা</li>
      </ul>
      <h2>যুক্ত হতে চান?</h2>
      <p>লেখা পাঠাতে বা স্বেচ্ছাসেবক হতে <router-link to="/blog_submission">লেখা জমা দিন</router-link> পাতাটি দেখুন, অথবা <router-link to="/contact">যোগাযোগ</router-link> করুন।</p>
    </div>

    <div v-else-if="source === 'social'" class="article__body prose">
      <p>নিংশিং চে শুধু ওয়েবসাইট নয় — মাঠপর্যায়ে ভাষা সংরক্ষণের কাজেও যুক্ত থাকতে চায়।</p>
      <h2>আমাদের কার্যক্রম</h2>
      <ul>
        <li>বিদ্যালয় ও ক্লাবে বিষ্ণুপ্রিয়া মণিপুরি ভাষার পাঠচক্র</li>
        <li>বয়স্কদের সাক্ষাৎকার নিয়ে শব্দভাণ্ডার সংরক্ষণ</li>
        <li>লোকগান ও বাদ্যযন্ত্রের রেকর্ডিং</li>
        <li>নতুন লেখকদের জন্য কর্মশালা</li>
      </ul>
      <p>এই কাজে যোগ দিতে চাইলে <router-link to="/contact">যোগাযোগ করুন</router-link>।</p>
    </div>

    <div v-else class="article__body prose">
      <p>আপনার লেখা, গান, ছবি বা বই আমাদের কাছে পাঠাতে পারেন। প্রকাশের আগে সম্পাদনা করা হয়।</p>
      <h2>কী পাঠাবেন</h2>
      <ul>
        <li>নিবন্ধ বা গল্প — শব্দে লেখা, বিষ্ণুপ্রিয়া মণিপুরি অথবা বাংলায়</li>
        <li>সঙ্গীত — শিরোনাম, শিল্পী এবং ফাইল</li>
        <li>বই — শিরোনাম, লেখক এবং PDF</li>
      </ul>
      <h2>কীভাবে পাঠাবেন</h2>
      <p>ইমেইলে পাঠান অথবা <router-link to="/contact">যোগাযোগ</router-link> পাতার ফর্ম ব্যবহার করুন। আপনার নাম ও পরিচিতি সঙ্গে দিলে সুবিধা হয়।</p>
    </div>
  </div>
</template>
