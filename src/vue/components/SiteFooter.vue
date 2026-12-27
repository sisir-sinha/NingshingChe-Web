<script setup lang="ts">
const links = [
  { to: '/about-us', label: 'আমাদের কথা' },
  { to: '/contact', label: 'যোগাযোগ' },
  { to: '/social-activities', label: 'সামাজিক কার্যকলাপ' },
  { to: '/blog_submission', label: 'লেখা জমা দিন' },
  { to: '/privacy-policy', label: 'গোপনীয়তা নীতি' },
  { to: '/delete-account', label: 'অ্যাকাউন্ট মুছুন' },
];
</script>

<template>
  <footer class="footer">
    <div class="container footer__grid">
      <div class="footer__about">
        <span class="brand brand--footer">
          <img class="brand__logo" src="https://surajit-singha-sisir.github.io/NingshingCheNew/NingshingChe-Logo.png" alt="" width="40" height="40" loading="lazy" />
          <span class="brand__text">
            <span class="brand__name">নিংশিং চে</span>
            <span class="brand__tag">বিষ্ণুপ্রিয়া মণিপুরি তথ্যকোষ</span>
          </span>
        </span>
        <p>ইমার ঠারে সাহিত্য, সংস্কৃতি আর ইতিহাসকে এক জায়গায় জড়ো করার চেষ্টা — লেখা, বই, সঙ্গীত আর আলোচনার জন্য।</p>
      </div>

      <div class="footer__links">
        <h2 class="footer__title">দ্রুত লিংক</h2>
        <ul>
          <li v-for="link in links" :key="link.to"><router-link :to="link.to">{{ link.label }}</router-link></li>
        </ul>
      </div>

      <div class="footer__social">
        <h2 class="footer__title">আমাদের অনুসরণ করুন</h2>
        <ul>
          <li><a href="https://facebook.com" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-facebook" aria-hidden="true"></i> ফেসবুক</a></li>
          <li><a href="https://youtube.com" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-youtube" aria-hidden="true"></i> ইউটিউব</a></li>
          <li><a href="https://wa.me/" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> হোয়াটসঅ্যাপ</a></li>
        </ul>
      </div>

      <div class="footer__app">
        <h2 class="footer__title">অ্যাপ</h2>
        <p>অ্যান্ড্রয়েড অ্যাপে পড়ুন, অফলাইনেও।</p>
        <a class="btn btn--store" href="https://play.google.com/store" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-google-play" aria-hidden="true"></i> Play Store
        </a>
      </div>
    </div>

    <div class="footer__bar">
      <div class="container">
        <p>© {{ new Date().getFullYear() }} নিংশিং চে · সর্বস্বত্ব সংরক্ষিত</p>
      </div>
    </div>
  </footer>
</template>
