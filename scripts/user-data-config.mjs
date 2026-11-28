import { MODULE } from './constants.mjs';
import { SETTINGS } from './settings.mjs';
import { validate } from './generated/schema-validator.mjs';

/**
 * @property {Set<string>} object
 */
export class UserDataConfig extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.Application,
) {
  static DEFAULT_OPTIONS = {
    id: 'quick-npc-user-data-config',
    tag: 'form',
    window: {
      contentClasses: ['quick-npc-user-data-config'],
      title: 'QUICKNPC.settings.userDataFiles.name',
    },
    position: {
      width: 900,
      height: 'auto',
    },
    form: {
      closeOnSubmit: false,
      submitOnChange: true,
      handler: UserDataConfig.#handleFormChange,
    },
    actions: {
      delete: UserDataConfig.#onDeleteDataFile,
      refresh: UserDataConfig.#onRefreshDataFile,
      save: UserDataConfig.#onSave,
    },
  };

  static PARTS = {
    main: {
      id: 'main',
      template: '/modules/fabula-ultima-quick-npcs/templates/user-data-config.hbs',
    },
  };

  #cache = {};
  #dataFiles;

  constructor() {
    super();
    this.#dataFiles = new Set([...game.settings.get(MODULE, SETTINGS.userDataFiles)]);
  }

  static async #handleFormChange(event) {
    if (
      event.type === 'change' &&
      event.target instanceof foundry.applications.elements.HTMLFilePickerElement &&
      event.target.name === 'dataFile'
    ) {
      const dataFile = event.target.value;
      delete this.#cache[dataFile];
      this.#dataFiles.add(dataFile);
      this.render();
    }
  }

  static async #onSave() {
    await game.settings.set(MODULE, SETTINGS.userDataFiles, [...this.#dataFiles]);
    return this.close();
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const userDataFiles = [];
    for (let file of this.#dataFiles) {
      if (!(file in this.#cache)) {
        let fileFound = false;
        let fileValid = false;
        let type = 'unknown';
        try {
          const response = await fetch(file);
          if (response.ok) {
            fileFound = true;
            const data = await response.json();
            fileValid = validate(data);
            type = fileValid
              ? game.i18n.localize(`QUICKNPC.dataType.${data.type}`)
              : game.i18n.localize(`QUICKNPC.dataType.unknown`);
            if (!fileValid) {
              console.log('Could not validate file', file, validate.errors);
            }
          }
        } catch (ignored) {}

        this.#cache[file] = {
          fileName: file.substring(Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1),
          filePath: file,
          fileFound,
          fileValid,
          type,
        };
      }

      userDataFiles.push(this.#cache[file]);
    }
    context.userDataFiles = userDataFiles;
    return context;
  }

  static #onDeleteDataFile(event) {
    const idx = Number(event.target.closest('[data-index]').dataset.index);
    if (Number.isInteger(idx)) {
      const filesAsArray = [...this.#dataFiles];
      delete this.#cache[filesAsArray[idx]];
      filesAsArray.splice(idx, 1);
      this.#dataFiles = new Set(filesAsArray);
      this.render();
    }
  }

  static #onRefreshDataFile(event) {
    const idx = Number(event.target.closest('[data-index]').dataset.index);
    if (Number.isInteger(idx)) {
      const filesAsArray = [...this.#dataFiles];
      delete this.#cache[filesAsArray[idx]];
      this.render();
    }
  }
}
