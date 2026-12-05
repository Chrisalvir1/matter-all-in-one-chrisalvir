/** Derived from @matterbridge/core@3.11.6 dist/behaviors/doorLockServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { DoorLockServer } from '@matter/node/behaviors/door-lock';
import { DoorLock } from '@matter/types/clusters/door-lock';
import { getEnumDescription } from "../../../utils/dist/enumDescription.js";
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeDoorLockServer extends DoorLockServer.with(DoorLock.Feature.User, DoorLock.Feature.PinCredential, DoorLock.Feature.WeekDayAccessSchedules, DoorLock.Feature.YearDayAccessSchedules, DoorLock.Feature.HolidaySchedules).enable({
    events: { doorLockAlarm: true, lockOperation: true, lockOperationError: true },
    commands: { lockDoor: true, unlockDoor: true, unlockWithTimeout: true },
}) {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: initializing server (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        super.initialize();
    }
    async lockDoor(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: locking door (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.lockDoor', {
            command: 'lockDoor',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (!this.state.actuatorEnabled) {
            device.log.warn(`MatterbridgeDoorLockServer: actuator disabled, cannot lock door (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        device.log.debug(`MatterbridgeDoorLockServer: lockDoor called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.lockDoor(request);
        this.endpoint.emitCommand(DoorLock, 'lockDoor', request, this.context);
    }
    async unlockDoor(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: unlocking door (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.unlockDoor', {
            command: 'unlockDoor',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (!this.state.actuatorEnabled) {
            device.log.warn(`MatterbridgeDoorLockServer: actuator disabled, cannot unlock door (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        device.log.debug(`MatterbridgeDoorLockServer: unlockDoor called ${this.state.autoRelockTime ? 'with ' + this.state.autoRelockTime + ' seconds' : 'without'} autoRelockTime (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.unlockDoor(request);
        this.endpoint.emitCommand(DoorLock, 'unlockDoor', request, this.context);
    }
    async unlockWithTimeout(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: unlocking door with timeout ${request.timeout} seconds (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.unlockWithTimeout', {
            command: 'unlockWithTimeout',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (!this.state.actuatorEnabled) {
            device.log.warn(`MatterbridgeDoorLockServer: actuator disabled, cannot unlock door with timeout (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        device.log.debug(`MatterbridgeDoorLockServer: unlockWithTimeout called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.unlockWithTimeout(request);
        this.endpoint.emitCommand(DoorLock, 'unlockWithTimeout', request, this.context);
    }
    async setUser(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: setting user operationType ${getEnumDescription(DoorLock.DataOperationType, request.operationType)} userIndex ${request.userIndex} userName ${request.userName ?? 'null'} userUniqueId ${request.userUniqueId ?? 'null'} userStatus ${getEnumDescription(DoorLock.UserStatus, request.userStatus, { fallback: 'null' })} userType ${getEnumDescription(DoorLock.UserType, request.userType, { fallback: 'null' })} credentialRule ${getEnumDescription(DoorLock.CredentialRule, request.credentialRule, { fallback: 'null' })} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.setUser', {
            command: 'setUser',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: setUser called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setUser(request);
        this.endpoint.emitCommand(DoorLock, 'setUser', request, this.context);
    }
    async getUser(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: getting userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await device.commandHandler.executeHandler('DoorLock.getUser', {
            command: 'getUser',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (response !== undefined) {
            this.endpoint.emitCommand(DoorLock, 'getUser', request, this.context);
            return response;
        }
        device.log.debug(`MatterbridgeDoorLockServer: getUser called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const result = await super.getUser(request);
        this.endpoint.emitCommand(DoorLock, 'getUser', request, this.context);
        return result;
    }
    async clearUser(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: clearing userIndex ${request.userIndex} ${request.userIndex === 0xfffe ? '(all users)' : ''} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.clearUser', {
            command: 'clearUser',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: clearUser called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.clearUser(request);
        this.endpoint.emitCommand(DoorLock, 'clearUser', request, this.context);
    }
    async setCredential(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: setting credential operationType ${getEnumDescription(DoorLock.DataOperationType, request.operationType)} credentialType ${getEnumDescription(DoorLock.CredentialType, request.credential.credentialType)} credentialIndex ${request.credential.credentialIndex} credentialData ${Buffer.from(request.credentialData).toString('hex') ? '0x' + Buffer.from(request.credentialData).toString('hex') : '0x'} userIndex ${request.userIndex ?? 'null'} userStatus ${getEnumDescription(DoorLock.UserStatus, request.userStatus, { fallback: 'null' })} userType ${getEnumDescription(DoorLock.UserType, request.userType, { fallback: 'null' })} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.setCredential', {
            command: 'setCredential',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: setCredential called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.auth.isDuplicateCredential(request.credential.credentialType, request.credentialData, request.credential.credentialIndex)) {
            throw new DoorLock.DuplicateError(`MatterbridgeDoorLockServer: credential data duplicates another credential of the same type (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
        if (request.operationType === DoorLock.DataOperationType.Add && this.auth.findCredential(request.credential.credentialType, request.credential.credentialIndex)) {
            throw new DoorLock.OccupiedError(`MatterbridgeDoorLockServer: add operation targets an occupied credential index (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
        const result = await super.setCredential(request);
        this.endpoint.emitCommand(DoorLock, 'setCredential', request, this.context);
        return result;
    }
    async getCredentialStatus(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: getting credential status for credentialType ${getEnumDescription(DoorLock.CredentialType, request.credential.credentialType)} credentialIndex ${request.credential.credentialIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.getCredentialStatus', {
            command: 'getCredentialStatus',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: getCredentialStatus called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const result = await super.getCredentialStatus(request);
        this.endpoint.emitCommand(DoorLock, 'getCredentialStatus', request, this.context);
        return result;
    }
    async clearCredential(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: clearing credentialType ${request.credential ? getEnumDescription(DoorLock.CredentialType, request.credential.credentialType) : 'null'} credentialIndex ${request.credential ? request.credential.credentialIndex : 'null'} ${request.credential === null ? '(all credentials)' : ''} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.clearCredential', {
            command: 'clearCredential',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: clearCredential called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.clearCredential(request);
        this.endpoint.emitCommand(DoorLock, 'clearCredential', request, this.context);
    }
    async setWeekDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: setting week day schedule index ${request.weekDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.setWeekDaySchedule', {
            command: 'setWeekDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: setWeekDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setWeekDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'setWeekDaySchedule', request, this.context);
    }
    async getWeekDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: getting week day schedule index ${request.weekDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await device.commandHandler.executeHandler('DoorLock.getWeekDaySchedule', {
            command: 'getWeekDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (response !== undefined) {
            this.endpoint.emitCommand(DoorLock, 'getWeekDaySchedule', request, this.context);
            return response;
        }
        device.log.debug(`MatterbridgeDoorLockServer: getWeekDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const result = await super.getWeekDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'getWeekDaySchedule', request, this.context);
        return result;
    }
    async clearWeekDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: clearing week day schedule index ${request.weekDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.clearWeekDaySchedule', {
            command: 'clearWeekDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: clearWeekDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.clearWeekDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'clearWeekDaySchedule', request, this.context);
    }
    async setYearDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: setting year day schedule index ${request.yearDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.setYearDaySchedule', {
            command: 'setYearDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: setYearDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setYearDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'setYearDaySchedule', request, this.context);
    }
    async getYearDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: getting year day schedule index ${request.yearDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await device.commandHandler.executeHandler('DoorLock.getYearDaySchedule', {
            command: 'getYearDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (response !== undefined) {
            this.endpoint.emitCommand(DoorLock, 'getYearDaySchedule', request, this.context);
            return response;
        }
        device.log.debug(`MatterbridgeDoorLockServer: getYearDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const result = await super.getYearDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'getYearDaySchedule', request, this.context);
        return result;
    }
    async clearYearDaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: clearing year day schedule index ${request.yearDayIndex} for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.clearYearDaySchedule', {
            command: 'clearYearDaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: clearYearDaySchedule called for userIndex ${request.userIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.clearYearDaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'clearYearDaySchedule', request, this.context);
    }
    async setHolidaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: setting holiday schedule index ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.setHolidaySchedule', {
            command: 'setHolidaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: setHolidaySchedule called for holidayIndex ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setHolidaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'setHolidaySchedule', request, this.context);
    }
    async getHolidaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: getting holiday schedule index ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await device.commandHandler.executeHandler('DoorLock.getHolidaySchedule', {
            command: 'getHolidaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (response !== undefined) {
            this.endpoint.emitCommand(DoorLock, 'getHolidaySchedule', request, this.context);
            return response;
        }
        device.log.debug(`MatterbridgeDoorLockServer: getHolidaySchedule called for holidayIndex ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const result = await super.getHolidaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'getHolidaySchedule', request, this.context);
        return result;
    }
    async clearHolidaySchedule(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDoorLockServer: clearing holiday schedule index ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DoorLock.clearHolidaySchedule', {
            command: 'clearHolidaySchedule',
            request,
            cluster: DoorLockServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDoorLockServer: clearHolidaySchedule called for holidayIndex ${request.holidayIndex} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.clearHolidaySchedule(request);
        this.endpoint.emitCommand(DoorLock, 'clearHolidaySchedule', request, this.context);
    }
}
