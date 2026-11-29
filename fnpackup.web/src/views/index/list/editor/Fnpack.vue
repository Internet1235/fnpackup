<template>
    <div class="fnpack-wrap h-100">
        <el-descriptions :column="1" size="small" border class="w-100" :label-width="70">
            <el-descriptions-item :label="$t('fnpack.releaseMode')">
                <el-switch v-model="state.platform" :active-text="$t('fnpack.multiPlatform')" :inactive-text="$t('fnpack.singlePlatform')"/>
            </el-descriptions-item>
            <template v-if="state.platform">
                <el-descriptions-item :label="$t('fnpack.found')">
                    <template v-if="state.platforms.length > 0">
                        <el-checkbox-group v-model="state.platforms"> 
                            <template v-for="item in state.platformNames">
                                <el-checkbox :label="item" :value="item" />
                            </template>
                        </el-checkbox-group>
                    </template>
                    <template v-else>
                        <span class="red">{{ $t('fnpack.notFound') }}</span>
                    </template>
                </el-descriptions-item>
                <el-descriptions-item :label="$t('fnpack.targetPath')">
                    <el-input v-model="state.server"></el-input>
                </el-descriptions-item>
                <el-descriptions-item :label="$t('fnpack.multiPlatformLabel')">
                    <div>
                        <p>
                            {{ $t('fnpack.multiPlatformDesc1') }}<br/>
                            {{ $t('fnpack.multiPlatformDesc2', { server: state.server }) }}<br/>
                            {{ $t('fnpack.multiPlatformDesc3') }}
                        </p>
                    </div>
                </el-descriptions-item>
            </template>
            <template v-else>
                <el-descriptions-item :label="$t('fnpack.description')">
                    <div>
                        {{ $t('fnpack.singlePlatformDesc') }}
                    </div>
                </el-descriptions-item>
            </template>
            <el-descriptions-item>
                <div class="flex">
                    <el-button plain type="primary" @click="handleBuild" :loading="state.loading">{{ $t('fnpack.startBuild') }}</el-button>
                    <span class="flex-1"></span>
                    <el-checkbox :label="$t('fnpack.downloadAfterPack')" v-model="state.download" />
                    <el-checkbox :label="$t('fnpack.putUserSpace')" v-model="state.uspace" />
                </div>
            </el-descriptions-item>
        </el-descriptions>
    </div>
</template>

<script>
import { fetchFileList, fetchFileRead, fetchFileWrite, fetchProjectPack } from '@/api/api';
import { useLogger } from '../../logger';
import { useProjects } from '../list';
import { ElMessage, ElNotification } from 'element-plus';
import { onMounted, reactive } from 'vue';
import { t } from '@/i18n';

export default {
    match:/fnpack$/,
    width:500,
    height:'auto',
    setup () {
        
        const logger = useLogger();
        const projects = useProjects();
        const name = projects.value.page.path.split('/').filter(item=>item && item!='.')[0];

        const state = reactive({
            loading:false,
            platform:false,
            platformNames:[],
            platforms:[],
            download:false,
            uspace:false,
            server:'app/server/'
        });

        const download = (projectName,name)=>{
            let href = process.env.NODE_ENV === 'development' 
            ? `http://localhost:1069/file/download?path=./${projectName}/${name}`
            :  window.location.href.indexOf('index.cgi')>=0 
            ? `/cgi/ThirdParty/fnpackup/index.cgi/file/download?path=./${projectName}/${name}`
            : `/file/download?path=./${projectName}/${name}`;
            const a = document.createElement('a');
            a.target='_blank';
            a.href = href;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
        const loadSettings = ()=>{
            return new Promise((resolve,reject)=>{ 
                fetchFileRead(`./${name}/building/settings.json`)
                .then(res=>{
                    res = JSON.parse(res);
                    if(res){
                        state.platform = res.platform || false;
                        state.server = res.server || 'app/server/';
                        state.download = res.download  || false;
                        state.uspace = res.uspace  || false;
                        state.platforms = res.platforms || [];
                    }
                    resolve();
                }).catch(()=>{
                    resolve();
                })
            });
            
        }
        const saveSettings = ()=>{
            fetchFileWrite(`./${name}/building/settings.json`,JSON.stringify({
                platform:state.platform || false,
                server:state.server || 'app/server/',
                download:state.download || false,
                uspace:state.uspace || false,
                platforms:state.platforms || []
            },null,2)).then(()=>{}).catch(()=>{});
        }

        const handleBuild = async ()=>{
            saveSettings();
            if(state.platform && state.platforms.length == 0){
                ElMessage.error(t('fnpack.choosePlatform'));
                logger.value.error(t('fnpack.choosePlatform'));
                return false;
            }
            state.loading = true;
            logger.value.debug(t('fnpack.buildStart'));
            fetchProjectPack(name,state.platform ? state.platforms.join(','):'',state.server,`${state.uspace}`)
            .then(async (res)=>{
                res.forEach(c=>{
                    if(c.msg.indexOf('Packing successfully')>=0){
                        logger.value.success(c.msg);
                        ElNotification({
                            type: 'success',
                            title: t('fnpack.pack'),
                            message: t('fnpack.packSuccess', { fileName: c.fileName }),
                            duration:3000,
                        });
                        if(state.download){
                            download(name,c.fileName);
                        }
                        
                    }else{
                        ElNotification({
                            type: 'error',
                            title: t('fnpack.pack'),
                            message: t('fnpack.packFailed', { fileName: c.fileName }),
                            duration:3000,
                        });
                        logger.value.error(c.msg);
                    }
                });
                projects.value.load(); 
                
            }).catch((error)=>{
                const message = error.message || t('fnpack.buildFailed');
                logger.value.error(message);
                ElMessage.error(message);
            }).finally(()=>{
                state.loading = false;
            });
        }

        const loadPlatforms = ()=>{
            fetchFileList(`./${name}/building/platform/`,1,100)
            .then((res)=>{
                state.platformNames = res.list.filter(c=>c.if==false).map(c=>c.name);
                if(state.platforms.length == 0){
                    state.platforms = res.list.filter(c=>c.if==false).map(c=>c.name);
                }else{
                    state.platforms = state.platforms.filter(c=>state.platformNames.includes(c));
                }
                state.platform = state.platforms.length>0 && state.platform;
            }).catch(e=>{
                logger.value.error(`${e}`);
                ElMessage.error(t('fnpack.getPlatformFailed'));
            });
        }
        onMounted(()=>{
            loadSettings().then(()=>{
                loadPlatforms();
            });
        })

        return {projects,state,handleBuild}
    }
}
</script>

<style lang="stylus" scoped>
.fnpack-wrap{
    display: flex;
    justify-content: center;
}
</style>
