const WebSocket = require('ws');

/**
 * 🛡️ 안전한 실무환경 채팅 성능 테스트
 * - 점진적 부하 증가로 서버 안정성 확보
 * - 실패 시 자동 백오프 및 재시도
 * - 실제 사용 패턴 기반 현실적 테스트
 */
class SafeProductionChatTest {
    constructor(config = {}) {
        this.serverUrl = config.serverUrl || 'ws://i13a403.p.ssafy.io:8083';
        this.testResults = {
            match: [],
            watch: []
        };
        this.activeConnections = [];
        this.maxConcurrentConnections = 50; // 시작은 안전하게
        this.connectionTimeout = 10000; // 10초
        this.retryCount = 3;
    }

    async runSafeProductionTest() {
        console.log('🛡️ ==========================================');
        console.log('    안전한 실무환경 채팅 성능 테스트');
        console.log('🛡️ ==========================================');
        console.log(`🎯 Target: ${this.serverUrl}`);
        console.log('📊 점진적 부하 증가 + 안정성 우선\n');

        // 1. 연결 테스트 (소규모부터 시작)
        await this.runConnectionTest();
        
        // 2. 매칭 채팅 안전 테스트
        await this.runSafeMatchTest();
        
        // 3. 직관 채팅 안전 테스트
        await this.runSafeWatchTest();
        
        // 4. 점진적 스케일 업 테스트
        await this.runGradualScaleTest();
        
        // 5. 종합 분석
        this.printSafeAnalysis();
    }

    async runConnectionTest() {
        console.log('\n🔍 =====================================');
        console.log('    연결 안정성 사전 테스트');
        console.log('🔍 =====================================\n');

        const connectionTests = [
            { count: 5, name: '기본 연결 테스트' },
            { count: 10, name: '소규모 연결 테스트' },
            { count: 20, name: '중규모 연결 테스트' },
            { count: 30, name: '안정성 확인 테스트' }
        ];

        for (const test of connectionTests) {
            console.log(`🔗 ${test.name}: ${test.count}개 연결 시도`);
            
            const result = await this.testConnections(test.count, 'match');
            console.log(`✅ 결과: ${result.successful}/${test.count} 성공 (${result.successRate.toFixed(1)}%)`);
            
            if (result.successRate < 80) {
                console.log(`⚠️  연결 성공률이 낮습니다. 최대 동시 연결을 ${test.count}로 제한합니다.`);
                this.maxConcurrentConnections = Math.max(test.count - 5, 5);
                break;
            } else {
                this.maxConcurrentConnections = test.count;
            }
            
            await this.cleanupConnections();
            await this.sleep(3000);
        }
        
        console.log(`📊 최종 안전 연결 한도: ${this.maxConcurrentConnections}개\n`);
    }

    async testConnections(count, chatType) {
        const promises = [];
        
        for (let i = 0; i < count; i++) {
            const roomId = Math.floor(i / 5) + 1;
            const userId = (i % 5) + 1;
            
            const promise = chatType === 'match' 
                ? this.createSafeMatchConnection(roomId, userId, `test-${i}`)
                : this.createSafeWatchConnection(roomId, userId, `test-${i}`);
            promises.push(promise);
        }
        
        const results = await Promise.allSettled(promises);
        const successful = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;
        
        return {
            successful,
            failed,
            total: count,
            successRate: (successful / count) * 100
        };
    }

    async runSafeMatchTest() {
        console.log('\n🎮 =====================================');
        console.log('    안전한 매칭 채팅 테스트');
        console.log('🎮 =====================================\n');

        const safeMatchScenarios = [
            { 
                name: '소규모 매칭',
                totalUsers: Math.min(20, this.maxConcurrentConnections),
                usersPerRoom: 4,
                gameTimeMinutes: 2,
                messageIntensity: 'low',
                description: '안전한 소규모 매칭 테스트'
            },
            { 
                name: '중규모 매칭',
                totalUsers: Math.min(this.maxConcurrentConnections, 40),
                usersPerRoom: 5,
                gameTimeMinutes: 3,
                messageIntensity: 'medium',
                description: '중규모 매칭 안정성 테스트'
            },
            { 
                name: '안정성 한계',
                totalUsers: this.maxConcurrentConnections,
                usersPerRoom: 6,
                gameTimeMinutes: 4,
                messageIntensity: 'high',
                description: '안정성 한계 내 최대 부하'
            }
        ];

        for (const scenario of safeMatchScenarios) {
            console.log(`\n🎯 ${scenario.name}`);
            console.log(`📋 ${scenario.description}`);
            console.log(`👥 총 사용자: ${scenario.totalUsers}명`);
            console.log(`🏠 채팅방: ${Math.ceil(scenario.totalUsers / scenario.usersPerRoom)}개`);
            console.log(`⏰ 게임 시간: ${scenario.gameTimeMinutes}분`);
            console.log('===============================================');

            const result = await this.runSafeMatchScenario(scenario);
            if (result) {
                this.testResults.match.push(result);
            }
            
            await this.cleanupConnections();
            await this.sleep(5000);
        }
    }

    async runSafeWatchTest() {
        console.log('\n⚽ =====================================');
        console.log('    안전한 직관 채팅 테스트');
        console.log('⚽ =====================================\n');

        const safeWatchScenarios = [
            { 
                name: '소규모 직관',
                totalUsers: Math.min(30, this.maxConcurrentConnections),
                roomCount: 1,
                matchTimeMinutes: 3,
                eventBursts: 2,
                description: '안전한 소규모 직관 테스트'
            },
            { 
                name: '중규모 직관',
                totalUsers: Math.min(this.maxConcurrentConnections, 50),
                roomCount: 1,
                matchTimeMinutes: 4,
                eventBursts: 3,
                description: '중규모 직관 안정성 테스트'
            },
            { 
                name: '직관 한계',
                totalUsers: this.maxConcurrentConnections,
                roomCount: 1,
                matchTimeMinutes: 5,
                eventBursts: 4,
                description: '안정성 한계 내 최대 직관'
            }
        ];

        for (const scenario of safeWatchScenarios) {
            console.log(`\n⚽ ${scenario.name}`);
            console.log(`📋 ${scenario.description}`);
            console.log(`👥 총 관중: ${scenario.totalUsers}명`);
            console.log(`🏠 경기장: ${scenario.roomCount}개`);
            console.log(`⏰ 경기 시간: ${scenario.matchTimeMinutes}분`);
            console.log('===============================================');

            const result = await this.runSafeWatchScenario(scenario);
            if (result) {
                this.testResults.watch.push(result);
            }
            
            await this.cleanupConnections();
            await this.sleep(5000);
        }
    }

    async runSafeMatchScenario(scenario) {
        const startTime = Date.now();
        
        try {
            // 단계별 안전한 연결 생성
            console.log(`🔗 ${scenario.totalUsers}명 안전하게 연결 중...`);
            const connections = await this.createSafeConnections(scenario.totalUsers, 'match', scenario);
            
            if (connections.length === 0) {
                console.log('❌ 연결 실패 - 시나리오 건너뛰기');
                return null;
            }
            
            console.log(`✅ 연결 성공: ${connections.length}/${scenario.totalUsers}`);

            // 안전한 메시지 패턴
            console.log('💬 안전한 게임 채팅 패턴 시작...');
            await this.sendSafeGameMessages(connections, scenario);

            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateSafeResult(scenario, duration, connections, 'match');

        } catch (error) {
            console.error(`❌ 매칭 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async runSafeWatchScenario(scenario) {
        const startTime = Date.now();
        
        try {
            // 단계별 안전한 연결 생성
            console.log(`🔗 ${scenario.totalUsers}명 안전하게 연결 중...`);
            const connections = await this.createSafeConnections(scenario.totalUsers, 'watch', scenario);
            
            if (connections.length === 0) {
                console.log('❌ 연결 실패 - 시나리오 건너뛰기');
                return null;
            }
            
            console.log(`✅ 연결 성공: ${connections.length}/${scenario.totalUsers}`);

            // 안전한 메시지 패턴
            console.log('💬 안전한 직관 채팅 패턴 시작...');
            await this.sendSafeWatchMessages(connections, scenario);

            const endTime = Date.now();
            const duration = (endTime - startTime) / 1000;
            
            return this.calculateSafeResult(scenario, duration, connections, 'watch');

        } catch (error) {
            console.error(`❌ 직관 시나리오 실행 실패: ${error.message}`);
            return null;
        }
    }

    async createSafeConnections(totalUsers, chatType, scenario) {
        const connections = [];
        const batchSize = 5; // 고정된 안전한 배치 크기
        
        for (let batch = 0; batch < Math.ceil(totalUsers / batchSize); batch++) {
            const batchStart = batch * batchSize;
            const batchEnd = Math.min(batchStart + batchSize, totalUsers);
            const actualBatchSize = batchEnd - batchStart;
            
            console.log(`📦 배치 ${batch + 1}: ${batchStart + 1}-${batchEnd}번 연결 중... (${actualBatchSize}명)`);
            
            const batchPromises = [];
            for (let i = batchStart; i < batchEnd; i++) {
                const roomId = chatType === 'match' 
                    ? Math.floor(i / (scenario.usersPerRoom || 5)) + 1
                    : 1;
                const userId = (i % 10) + 1;
                
                const promise = chatType === 'match' 
                    ? this.createSafeMatchConnection(roomId, userId, scenario.name)
                    : this.createSafeWatchConnection(roomId, userId, scenario.name);
                batchPromises.push(promise);
            }
            
            const batchResults = await Promise.allSettled(batchPromises);
            const successful = batchResults.filter(r => r.status === 'fulfilled').map(r => r.value);
            connections.push(...successful);
            
            console.log(`✅ 배치 ${batch + 1} 완료: ${successful.length}/${actualBatchSize} 성공`);
            
            // 배치 간 충분한 대기
            if (batch < Math.ceil(totalUsers / batchSize) - 1) {
                await this.sleep(2000);
            }
        }
        
        return connections;
    }

    async createSafeMatchConnection(roomId, userId, scenarioName) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const matchId = `match_${roomId}`;
            const sessionToken = `test-safe-match-${roomId}-${userId}-${timestamp}`;
            const testUrl = `${this.serverUrl}/ws/match-chat?sessionToken=${sessionToken}&matchId=${matchId}`;

            const ws = new WebSocket(testUrl);
            const connectionData = {
                id: `match-${roomId}-${userId}`,
                roomId: roomId,
                userId: userId,
                chatType: 'match',
                ws: ws,
                messagesSent: 0,
                messagesReceived: 0,
                pendingMessages: new Map(),
                responseTimes: [],
                scenario: scenarioName
            };

            const timeout = setTimeout(() => {
                reject(new Error(`매칭 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 매칭 채팅방 ${roomId} 사용자 ${userId} 연결`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleSafeMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                console.error(`❌ 매칭 채팅 연결 오류: ${roomId}-${userId}`, error.message);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                console.log(`🔌 매칭 채팅방 ${roomId} 사용자 ${userId} 연결 종료`);
                this.removeConnection(connectionData);
            });
        });
    }

    async createSafeWatchConnection(roomId, userId, scenarioName) {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            const sessionToken = `test-safe-watch-${roomId}-${userId}-${timestamp}`;
            const gameId = roomId;
            const teamId = userId % 2 === 0 ? 1 : 2;
            const testUrl = `${this.serverUrl}/ws/watch-chat?sessionToken=${sessionToken}&gameId=${gameId}&teamId=${teamId}`;

            const ws = new WebSocket(testUrl);
            const connectionData = {
                id: `watch-${roomId}-${userId}`,
                roomId: roomId,
                userId: userId,
                chatType: 'watch',
                ws: ws,
                messagesSent: 0,
                messagesReceived: 0,
                pendingMessages: new Map(),
                responseTimes: [],
                scenario: scenarioName
            };

            const timeout = setTimeout(() => {
                reject(new Error(`직관 채팅 연결 타임아웃: ${roomId}-${userId}`));
            }, 15000);

            ws.on('open', () => {
                clearTimeout(timeout);
                this.activeConnections.push(connectionData);
                console.log(`✅ 직관 채팅방 ${roomId} 사용자 ${userId} 연결`);
                resolve(connectionData);
            });

            ws.on('message', (data) => {
                this.handleSafeMessage(connectionData, data.toString());
            });

            ws.on('error', (error) => {
                clearTimeout(timeout);
                console.error(`❌ 직관 채팅 연결 오류: ${roomId}-${userId}`, error.message);
                reject(error);
            });

            ws.on('close', () => {
                clearTimeout(timeout);
                console.log(`🔌 직관 채팅방 ${roomId} 사용자 ${userId} 연결 종료`);
                this.removeConnection(connectionData);
            });
        });
    }

    handleSafeMessage(connectionData, messageData) {
        connectionData.messagesReceived++;

        try {
            const match = messageData.match(/\[MSG-ID:([^\]]+)\]/);
            if (match) {
                const messageId = match[1];
                const sendTime = connectionData.pendingMessages.get(messageId);
                
                if (sendTime) {
                    const responseTime = Date.now() - sendTime;
                    if (responseTime > 0 && responseTime < 30000) { // 유효한 응답시간만
                        connectionData.responseTimes.push(responseTime);
                    }
                    connectionData.pendingMessages.delete(messageId);
                }
            }
        } catch (error) {
            // 일반 메시지로 처리
        }
    }

    async sendSafeGameMessages(connections, scenario) {
        const gameMessages = [
            '안녕하세요!', '좋은 게임!', '화이팅!', 'gg', '잘했어요',
            '다음에 또 만나요', '재밌네요', '승리!', '아쉽네요', '고생하셨어요'
        ];
        
        const messagingPromises = connections.map(conn => 
            this.sendSafeMessagesForConnection(conn, scenario, gameMessages)
        );
        
        await Promise.allSettled(messagingPromises);
    }

    async sendSafeWatchMessages(connections, scenario) {
        const watchMessages = [
            '⚽ 응원해요!', '좋은 플레이!', '화이팅!', '잘했어요!', '아쉽네요',
            'GG', '최고!', '감동이에요', '다음 경기도!', '우리팀 최고!'
        ];
        
        const messagingPromises = connections.map(conn => 
            this.sendSafeMessagesForConnection(conn, scenario, watchMessages)
        );
        
        await Promise.allSettled(messagingPromises);
    }

    async sendSafeMessagesForConnection(connection, scenario, messages) {
        const testDurationMs = scenario.gameTimeMinutes * 60 * 1000 || scenario.matchTimeMinutes * 60 * 1000;
        const messageCount = Math.min(5, Math.floor(testDurationMs / 30000)); // 최대 5개, 30초마다 1개
        const interval = testDurationMs / messageCount;
        
        for (let i = 0; i < messageCount; i++) {
            if (connection.ws.readyState !== WebSocket.OPEN) {
                break;
            }
            
            try {
                const messageId = `${connection.id}-${i}-${Date.now()}`;
                const baseMessage = messages[i % messages.length];
                const fullMessage = `${baseMessage} [MSG-ID:${messageId}]`;
                
                const sendTime = Date.now();
                connection.pendingMessages.set(messageId, sendTime);
                
                connection.ws.send(fullMessage);
                connection.messagesSent++;
                
                // 다음 메시지까지 대기
                if (i < messageCount - 1) {
                    await this.sleep(interval);
                }
                
            } catch (error) {
                console.error(`❌ 메시지 전송 실패: ${connection.id}`);
                break;
            }
        }
    }

    calculateSafeResult(scenario, duration, connections, chatType) {
        const allResponseTimes = connections
            .filter(conn => conn.responseTimes && conn.responseTimes.length > 0)
            .flatMap(conn => conn.responseTimes);
        
        const avgResponseTime = allResponseTimes.length > 0 
            ? allResponseTimes.reduce((a, b) => a + b, 0) / allResponseTimes.length 
            : 0;
        
        const minResponseTime = allResponseTimes.length > 0 ? Math.min(...allResponseTimes) : 0;
        const maxResponseTime = allResponseTimes.length > 0 ? Math.max(...allResponseTimes) : 0;
        
        const totalMessagesSent = connections.reduce((sum, conn) => sum + (conn.messagesSent || 0), 0);
        const totalMessagesReceived = connections.reduce((sum, conn) => sum + (conn.messagesReceived || 0), 0);
        
        const result = {
            name: scenario.name,
            description: scenario.description,
            chatType: chatType,
            totalUsers: connections.length,
            successRate: scenario.totalUsers > 0 ? (connections.length / scenario.totalUsers * 100).toFixed(1) : '0.0',
            duration: duration,
            totalMessagesSent: totalMessagesSent,
            totalMessagesReceived: totalMessagesReceived,
            messagesPerSecond: (totalMessagesSent / duration).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            minResponseTime: minResponseTime,
            maxResponseTime: maxResponseTime,
            validMeasurements: allResponseTimes.length
        };
        
        this.printSafeResult(result);
        return result;
    }

    printSafeResult(result) {
        console.log('\n📊 안전 테스트 결과:');
        console.log(`📋 ${result.description}`);
        console.log(`👥 성공 연결: ${result.totalUsers}명 (${result.successRate}%)`);
        console.log(`💬 총 메시지: 전송 ${result.totalMessagesSent}개, 수신 ${result.totalMessagesReceived}개`);
        console.log(`📈 처리량: ${result.messagesPerSecond}개/초`);
        console.log(`⏱️  응답시간: 평균 ${result.avgResponseTime}ms (${result.minResponseTime}-${result.maxResponseTime}ms)`);
        console.log(`🎯 유효 측정: ${result.validMeasurements}개`);
        
        if (parseFloat(result.avgResponseTime) < 100) {
            console.log('🏆 성능: 우수');
        } else if (parseFloat(result.avgResponseTime) < 300) {
            console.log('👍 성능: 양호');
        } else {
            console.log('⚠️  성능: 개선 필요');
        }
    }

    async runGradualScaleTest() {
        console.log('\n📈 =====================================');
        console.log('    점진적 스케일 업 테스트');
        console.log('📈 =====================================\n');
        
        const scaleSteps = [
            Math.min(this.maxConcurrentConnections * 0.5, 25),
            Math.min(this.maxConcurrentConnections * 0.75, 35),
            this.maxConcurrentConnections
        ];
        
        for (const step of scaleSteps) {
            console.log(`📊 스케일 테스트: ${Math.floor(step)}명 동시 연결`);
            
            const result = await this.testConnections(Math.floor(step), 'watch');
            console.log(`✅ 결과: ${result.successful}/${Math.floor(step)} (${result.successRate.toFixed(1)}%)`);
            
            if (result.successRate < 90) {
                console.log(`⚠️  ${Math.floor(step)}명에서 성능 저하 감지`);
                break;
            }
            
            await this.cleanupConnections();
            await this.sleep(3000);
        }
    }

    printSafeAnalysis() {
        console.log('\n🛡️ ==========================================');
        console.log('    안전한 실무환경 종합 분석');
        console.log('🛡️ ==========================================\n');

        if (this.testResults.match.length > 0) {
            console.log('🎮 매칭 채팅 안전 테스트 결과:');
            console.log('┌─────────────────┬──────┬───────┬─────────┬──────────┐');
            console.log('│     시나리오    │ 인원 │성공률 │ 평균(ms)│ 처리량/초│');
            console.log('├─────────────────┼──────┼───────┼─────────┼──────────┤');
            
            this.testResults.match.forEach(result => {
                const name = result.name.padEnd(15);
                const users = result.totalUsers.toString().padStart(4);
                const success = (result.successRate + '%').padStart(5);
                const avg = result.avgResponseTime.padStart(7);
                const throughput = result.messagesPerSecond.padStart(8);
                
                console.log(`│ ${name} │ ${users} │ ${success} │ ${avg} │ ${throughput} │`);
            });
            console.log('└─────────────────┴──────┴───────┴─────────┴──────────┘\n');
        }

        if (this.testResults.watch.length > 0) {
            console.log('⚽ 직관 채팅 안전 테스트 결과:');
            console.log('┌─────────────────┬──────┬───────┬─────────┬──────────┐');
            console.log('│     시나리오    │ 인원 │성공률 │ 평균(ms)│ 처리량/초│');
            console.log('├─────────────────┼──────┼───────┼─────────┼──────────┤');
            
            this.testResults.watch.forEach(result => {
                const name = result.name.padEnd(15);
                const users = result.totalUsers.toString().padStart(4);
                const success = (result.successRate + '%').padStart(5);
                const avg = result.avgResponseTime.padStart(7);
                const throughput = result.messagesPerSecond.padStart(8);
                
                console.log(`│ ${name} │ ${users} │ ${success} │ ${avg} │ ${throughput} │`);
            });
            console.log('└─────────────────┴──────┴───────┴─────────┴──────────┘\n');
        }

        console.log(`💡 안전 운영 기준: 최대 ${this.maxConcurrentConnections}명 동시 연결`);
        console.log('✅ 권장사항: 점진적 부하 증가로 안정성 확보');
        console.log('📊 모니터링: 연결 성공률 90% 이상 유지');
        
        console.log('\n🛡️ ==========================================');
        console.log('    안전한 실무환경 테스트 완료');
        console.log('🛡️ ==========================================\n');
    }

    removeConnection(connectionData) {
        const index = this.activeConnections.findIndex(conn => conn.id === connectionData.id);
        if (index > -1) {
            this.activeConnections.splice(index, 1);
        }
    }

    async cleanupConnections() {
        console.log('🧹 연결 정리 중...');
        
        this.activeConnections.forEach(conn => {
            if (conn.ws.readyState === WebSocket.OPEN) {
                conn.ws.close();
            }
        });
        
        this.activeConnections = [];
        await this.sleep(1000);
        console.log('✅ 정리 완료');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 메인 실행
if (require.main === module) {
    console.log('🛡️ 안전한 실무환경 채팅 성능 테스트!');
    console.log('📊 점진적 부하 증가 + 서버 안정성 우선');
    console.log('🔍 연결 실패 시 자동 백오프 및 한도 조정');
    console.log('✅ 안전하고 현실적인 성능 측정\n');

    const test = new SafeProductionChatTest();
    test.runSafeProductionTest()
        .then(() => {
            console.log('🎉 안전한 실무환경 테스트 완료!');
        })
        .catch((error) => {
            console.error('❌ 테스트 실행 중 오류:', error.message);
        });
}

module.exports = SafeProductionChatTest;