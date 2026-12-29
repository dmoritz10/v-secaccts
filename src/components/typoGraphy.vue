<template>
  <v-dialog v-model="typoGraphy">
    <!-- Typography -->
    <v-card class="mb-4">
      <v-card-title class="d-flex justify-space-between align-center">
        Vuetify 4 Typography Classes
        <v-btn icon="mdi-close" variant="text" size="small" color="grey-darken-2" @click="typoGraphy = false" />
      </v-card-title>

      <v-text-field v-model="sampleText" label="Sample Text" variant="outlined" density="compact" />

      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Class</th>
            <th>Size</th>
            <th>Weight</th>
            <th>Example</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="item in typography" :key="item.class">
            <td class="text-no-wrap">{{ item.class }}</td>
            <td>{{ item.size }}px</td>
            <td>{{ item.weight }}</td>
            <td :class="item.class">{{ sampleText }}</td>
          </tr>
        </tbody>
      </v-table>
      <v-divider class="my-5"></v-divider>

      <!-- Font Weights -->
      <v-card-title>Font Weight Classes</v-card-title>

      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Class</th>
            <th>Weight</th>
            <th>Example</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="item in fontWeights" :key="item.class">
            <td>{{ item.class }}</td>
            <td>{{ item.weight }}</td>
            <td class="text-title-large" :class="item.class">
              {{ sampleText }}
            </td>
          </tr>
        </tbody>
      </v-table>
      <v-divider class="my-5"></v-divider>

      <!-- Text Utilities -->
      <v-card-title>Text Utility Classes</v-card-title>

      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Class</th>
            <th>Example</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="item in textUtilities" :key="item">
            <td class="text-no-wrap">{{ item }}</td>
            <td>
              <div class="text-title-medium" :class="item">
                {{ sampleText }}
              </div>
            </td>
          </tr>
        </tbody>
      </v-table>

      <!-- Responsive Typography -->
      <v-card-title>Responsive Typography</v-card-title>

      <v-card-text>
        <div class="text-body-small mb-3">Resize the window to see the text size change.</div>

        <div
          class="text-body-small text-sm-body-medium text-md-body-large text-lg-title-large text-xl-headline-small text-xxl-headline-large">
          {{ sampleText }}
        </div>
      </v-card-text>
      <v-divider class="my-5"></v-divider>

      <!-- Theme Colors -->
      <v-card-title class="mt-3">Theme Colors</v-card-title>

      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Color</th>
            <th>
              Text Example
              <br />
              text-
            </th>
            <th>
              Background Example
              <br />
              bg-
            </th>
            <th>
              Button Example
              <br />
              Use color=""
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="color in themeColors" :key="color">
            <td>{{ color }}</td>

            <td :class="`text-${color}`">
              {{ sampleText }}
            </td>

            <td>
              <div :class="`bg-${color}`" class="pa-2 rounded">
                {{ sampleText }}
              </div>
            </td>

            <td>
              <v-btn :color="color" variant="flat">
                {{ color }}
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
      <v-divider class="my-5"></v-divider>

      <!-- Material Palette Colors -->
      <v-card-title>Material Palette Colors</v-card-title>

      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Color</th>
            <th>
              Text Example
              <br />
              text-
            </th>
            <th>
              Background Example
              <br />
              bg-
            </th>
            <th>
              Button Example
              <br />
              Use color=""
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="color in materialColors" :key="color">
            <td>{{ color }}</td>

            <td :class="`text-${color}`">
              {{ sampleText }}
            </td>

            <td>
              <div :class="`bg-${color}`" class="pa-2 rounded">
                {{ sampleText }}
              </div>
            </td>

            <td>
              <v-btn :color="color" variant="flat">
                {{ color }}
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
      <v-divider class="my-5"></v-divider>

      <v-card-title>Color Variations - text- and bg-</v-card-title>

      <v-card-text>
        <div v-for="color in variationColors" :key="color" class="mb-4">
          <div class="text-title-medium mb-2">{{ color }}</div>

          <div class="d-flex flex-wrap ga-1">
            <div
              v-for="variation in colorVariations"
              :key="variation"
              :class="`bg-${color}${variation ? '-' + variation : ''}`"
              class="pa-3 rounded text-center"
              style="min-width: 100px">
              {{ variation || 'base' }}
            </div>
          </div>
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref } from 'vue';
const typoGraphy = defineModel();

const sampleText = ref('The quick brown fox jumps over the lazy dog.');

const typography = [
  { class: 'text-display-large', size: 57, weight: 400 },
  { class: 'text-display-medium', size: 45, weight: 400 },
  { class: 'text-display-small', size: 36, weight: 400 },

  { class: 'text-headline-large', size: 32, weight: 400 },
  { class: 'text-headline-medium', size: 28, weight: 400 },
  { class: 'text-headline-small', size: 24, weight: 400 },

  { class: 'text-title-large', size: 22, weight: 400 },
  { class: 'text-title-medium', size: 16, weight: 500 },
  { class: 'text-title-small', size: 14, weight: 500 },

  { class: 'text-body-large', size: 16, weight: 400 },
  { class: 'text-body-medium', size: 14, weight: 400 },
  { class: 'text-body-small', size: 12, weight: 400 },

  { class: 'text-label-large', size: 14, weight: 500 },
  { class: 'text-label-medium', size: 12, weight: 500 },
  { class: 'text-label-small', size: 11, weight: 500 },
];

const fontWeights = [
  { class: 'font-weight-thin', weight: 100 },
  { class: 'font-weight-light', weight: 300 },
  { class: 'font-weight-regular', weight: 400 },
  { class: 'font-weight-medium', weight: 500 },
  { class: 'font-weight-semibold', weight: 600 },
  { class: 'font-weight-bold', weight: 700 },
  { class: 'font-weight-black', weight: 900 },
  { class: 'font-italic', weight: 'Italic' },
];

const textUtilities = [
  'text-left',
  'text-center',
  'text-right',
  'text-start',
  'text-end',
  'text-justify',
  'text-no-wrap',
  'text-wrap',
  'text-truncate',
  'text-break',
  'text-uppercase',
  'text-lowercase',
  'text-capitalize',
  'text-none',
  'text-decoration-none',
  'text-decoration-underline',
  'text-decoration-overline',
  'text-decoration-line-through',
  'text-high-emphasis',
  'text-medium-emphasis',
  'text-disabled',
];

const themeColors = [
  'primary',
  'secondary',
  'success',
  'info',
  'warning',
  'error',
  'background',
  'surface',
  'surface-variant',
];

const materialColors = [
  'red',
  'pink',
  'purple',
  'deep-purple',
  'indigo',
  'blue',
  'light-blue',
  'cyan',
  'teal',
  'green',
  'light-green',
  'lime',
  'yellow',
  'amber',
  'orange',
  'deep-orange',
  'brown',
  'blue-grey',
  'grey',
  'black',
  'white',
];

const variationColors = [
  'red',
  'pink',
  'purple',
  'deep-purple',
  'indigo',
  'blue',
  'light-blue',
  'cyan',
  'teal',
  'green',
  'light-green',
  'lime',
  'yellow',
  'amber',
  'orange',
  'deep-orange',
  'brown',
  'blue-grey',
  'grey',
];

const colorVariations = [
  'lighten-5',
  'lighten-4',
  'lighten-3',
  'lighten-2',
  'lighten-1',
  '',
  'darken-1',
  'darken-2',
  'darken-3',
  'darken-4',
];
</script>
